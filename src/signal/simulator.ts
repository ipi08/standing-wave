// MossSimulator: sums the layers per channel with per-layer propagation delay,
// adds per-electrode drift and noise, and emits readings at a fixed interval of
// signal time, however much `speed` compresses it. Exports the pure
// createSampler/resolveSimulatorOptions too. Must stay deterministic for a
// given seed; no Math.random, no hardware, no app settings (callers pass them).
import {
  DEFAULT_LAYERS,
  LAYER_FACTORIES,
  LAYER_NAMES,
  type LayerFn,
  type LayerName,
  type LayerOptions,
} from "./layers.js";
import { gaussian, hash, rng } from "./random.js";
import { DAY, MAX_CHANNELS, type Frame, type SignalSource } from "./types.js";

export type DriftOptions = {
  amplitudeMv: number;
  periodMs: number;
};

export type SimulatorOptions = {
  /** 1–8, default 4. */
  channels?: number;
  seed?: number;
  /** Distance between neighbouring electrodes, default 15 mm. */
  spacingMm?: number;
  /** Time compression: simulated ms per wall-clock ms. Default 1. */
  speed?: number;
  /** Wall-clock ms between timer ticks. Default 50 (20 Hz). */
  tickMs?: number;
  /** Signal time between readings, whatever the speed. Default 50 (20 readings per second). */
  readingIntervalMs?: number;
  /** Simulated time of the first frame. Default 0. */
  startMs?: number;
  /** SD of independent per-channel measurement noise. */
  noiseMv?: number;
  /** Independent per-electrode baseline drift; not propagated. `false` disables it. */
  drift?: Partial<DriftOptions> | false;
  /** Override or disable (`false`) individual layers. */
  layers?: { [K in LayerName]?: Partial<LayerOptions[K]> | false };
};

export type SimulatorConfig = {
  channels: number;
  seed: number;
  spacingMm: number;
  speed: number;
  tickMs: number;
  readingIntervalMs: number;
  startMs: number;
  noiseMv: number;
  drift: DriftOptions | false;
  layers: { [K in LayerName]: LayerOptions[K] | false };
};

export const DEFAULT_DRIFT: DriftOptions = { amplitudeMv: 1, periodMs: 3 * DAY };

/** Delay before a wave travelling at `speedMmPerS` reaches channel `k`. */
export function channelDelayMs(spacingMm: number, speedMmPerS: number, k: number): number {
  return ((spacingMm * k) / speedMmPerS) * 1_000;
}

function requirePositive(name: string, v: number): void {
  if (!Number.isFinite(v) || v <= 0) throw new RangeError(`${name} must be a positive number, got ${v}`);
}

function resolveLayers(o: SimulatorOptions["layers"]): SimulatorConfig["layers"] {
  const out = {} as Record<LayerName, unknown>;
  for (const name of LAYER_NAMES) {
    const given = o?.[name];
    out[name] = given === false ? false : { ...DEFAULT_LAYERS[name], ...given };
  }
  return out as SimulatorConfig["layers"];
}

function validateLayers(layers: SimulatorConfig["layers"]): void {
  for (const name of LAYER_NAMES) {
    const l = layers[name];
    if (l !== false) requirePositive(`layers.${name}.speedMmPerS`, l.speedMmPerS);
  }
  const fs = layers.fastSpikes;
  if (fs !== false) {
    requirePositive("layers.fastSpikes.widthMs", fs.widthMs);
    if (!(fs.rateHz >= 0)) throw new RangeError(`layers.fastSpikes.rateHz must be >= 0, got ${fs.rateHz}`);
  }
  for (const name of ["mediumOscillation", "slowWaves"] as const) {
    const l = layers[name];
    if (l !== false) requirePositive(`layers.${name}.periodMs`, l.periodMs);
  }
  const st = layers.spikeTrains;
  if (st !== false) {
    if (!Number.isInteger(st.minSpikes) || !Number.isInteger(st.maxSpikes) || st.minSpikes < 1 || st.maxSpikes < st.minSpikes) {
      throw new RangeError(`layers.spikeTrains: need integers 1 <= minSpikes <= maxSpikes`);
    }
    if (!(st.minSpikeMs > 0 && st.maxSpikeMs >= st.minSpikeMs)) {
      throw new RangeError(`layers.spikeTrains: need 0 < minSpikeMs <= maxSpikeMs`);
    }
    if (st.maxSpikes * st.maxSpikeMs > st.intervalMs) {
      throw new RangeError(`layers.spikeTrains: intervalMs must fit the longest possible train`);
    }
  }
  const dp = layers.depolarisation;
  if (dp !== false) {
    requirePositive("layers.depolarisation.riseMs", dp.riseMs);
    requirePositive("layers.depolarisation.fallMs", dp.fallMs);
    requirePositive("layers.depolarisation.refractoryMs", dp.refractoryMs);
    if (dp.riseMs + dp.fallMs + dp.refractoryMs > dp.meanIntervalMs) {
      throw new RangeError(`layers.depolarisation: meanIntervalMs must be >= rise + fall + refractory`);
    }
  }
}

export function resolveSimulatorOptions(o: SimulatorOptions = {}): SimulatorConfig {
  const config: SimulatorConfig = {
    channels: o.channels ?? 4,
    seed: o.seed ?? 1,
    spacingMm: o.spacingMm ?? 15,
    speed: o.speed ?? 1,
    tickMs: o.tickMs ?? 50,
    readingIntervalMs: o.readingIntervalMs ?? 50,
    startMs: o.startMs ?? 0,
    noiseMv: o.noiseMv ?? 0.02,
    drift: o.drift === false ? false : { ...DEFAULT_DRIFT, ...o.drift },
    layers: resolveLayers(o.layers),
  };
  if (!Number.isInteger(config.channels) || config.channels < 1 || config.channels > MAX_CHANNELS) {
    throw new RangeError(`channels must be an integer 1–${MAX_CHANNELS}, got ${config.channels}`);
  }
  requirePositive("spacingMm", config.spacingMm);
  requirePositive("speed", config.speed);
  requirePositive("tickMs", config.tickMs);
  requirePositive("readingIntervalMs", config.readingIntervalMs);
  if (!Number.isFinite(config.startMs)) throw new RangeError(`startMs must be finite`);
  if (!(config.noiseMv >= 0)) throw new RangeError(`noiseMv must be >= 0, got ${config.noiseMv}`);
  if (config.drift !== false) requirePositive("drift.periodMs", config.drift.periodMs);
  validateLayers(config.layers);
  return config;
}

const NOISE_ID = 100;
const DRIFT_ID = 101;

/** Pure, seeded sampler: the same config and time always give the same channels. */
export function createSampler(config: SimulatorConfig): (tMs: number) => number[] {
  const layers: { fn: LayerFn; delays: number[] }[] = [];
  for (const name of LAYER_NAMES) {
    const o = config.layers[name];
    if (o === false) continue;
    const fn = (LAYER_FACTORIES[name] as (o: LayerOptions[LayerName], seed: number) => LayerFn)(o, config.seed);
    const delays = Array.from({ length: config.channels }, (_, k) => channelDelayMs(config.spacingMm, o.speedMmPerS, k));
    layers.push({ fn, delays });
  }

  const drift = config.drift;
  const driftPhases = Array.from({ length: config.channels }, (_, k) => rng(hash(config.seed, DRIFT_ID, k))() * 2 * Math.PI);

  return (t) =>
    Array.from({ length: config.channels }, (_, k) => {
      let v = 0;
      for (const l of layers) v += l.fn(t - (l.delays[k] ?? 0));
      if (drift !== false) {
        v += drift.amplitudeMv * Math.sin((2 * Math.PI * t) / drift.periodMs + (driftPhases[k] ?? 0));
      }
      if (config.noiseMv > 0) {
        v += config.noiseMv * gaussian(rng(hash(config.seed, NOISE_ID, k, Math.round(t))));
      }
      return v;
    });
}

export class MossSimulator implements SignalSource {
  readonly config: SimulatorConfig;
  readonly sampleAt: (tMs: number) => number[];
  private readonly listeners: ((f: Frame) => void)[] = [];
  private timer: ReturnType<typeof setInterval> | undefined;
  private tick = 0;
  private nextReading = 0;

  constructor(options: SimulatorOptions = {}) {
    this.config = resolveSimulatorOptions(options);
    this.sampleAt = createSampler(this.config);
  }

  /** Signal time that passes on each timer tick. */
  get signalMsPerTick(): number {
    return this.config.tickMs * this.config.speed;
  }

  onFrame(cb: (f: Frame) => void): void {
    this.listeners.push(cb);
  }

  /** Emits the readings due now, then keeps emitting on every tick. */
  start(): void {
    if (this.timer !== undefined) return;
    this.emitDueReadings();
    this.timer = setInterval(() => this.emitDueReadings(), this.config.tickMs);
  }

  stop(): void {
    clearInterval(this.timer);
    this.timer = undefined;
  }

  /**
   * Advances signal time by one tick and emits every reading that falls due.
   * One tick can hold many readings (at speed 600 with 50 ms readings, 600)
   * or none, so the spacing between readings never depends on `speed`.
   */
  private emitDueReadings(): void {
    const { startMs, readingIntervalMs } = this.config;
    const signalNowMs = startMs + this.tick * this.signalMsPerTick;
    this.tick++;
    // The small margin keeps floating-point rounding from skipping a reading that is exactly due.
    while (startMs + this.nextReading * readingIntervalMs <= signalNowMs + 1e-6) {
      const t = startMs + this.nextReading * readingIntervalMs;
      this.nextReading++;
      const channels = this.sampleAt(t);
      for (const cb of this.listeners) cb({ t, channels: [...channels] });
    }
  }
}
