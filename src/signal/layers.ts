// The moss signal layers as pure functions of simulated time (ms → mV at
// channel 0): fast spikes, medium oscillation, spike trains, slow waves,
// large depolarisation, plus their options and defaults. No timers or I/O.
import { hash, poisson, rng } from "./random.js";
import { HOUR, MINUTE } from "./types.js";

/** A layer is a pure function of simulated time (ms) to mV, as seen at channel 0. */
export type LayerFn = (tMs: number) => number;

export type FastSpikesOptions = {
  amplitudeMv: number;
  rateHz: number;
  /** Gaussian pulse width, ±1 SD. */
  widthMs: number;
  speedMmPerS: number;
};

export type OscillationOptions = {
  amplitudeMv: number;
  periodMs: number;
  speedMmPerS: number;
};

export type SpikeTrainOptions = {
  amplitudeMv: number;
  minSpikes: number;
  maxSpikes: number;
  minSpikeMs: number;
  maxSpikeMs: number;
  /** At most one train starts in each interval of this length. */
  intervalMs: number;
  /** Chance that a train occurs in a given interval. */
  probability: number;
  speedMmPerS: number;
};

export type DepolarisationOptions = {
  peakMv: number;
  troughMv: number;
  riseMs: number;
  fallMs: number;
  refractoryMs: number;
  meanIntervalMs: number;
  speedMmPerS: number;
};

export type LayerOptions = {
  fastSpikes: FastSpikesOptions;
  mediumOscillation: OscillationOptions;
  spikeTrains: SpikeTrainOptions;
  slowWaves: OscillationOptions;
  depolarisation: DepolarisationOptions;
};

export type LayerName = keyof LayerOptions;

export const LAYER_NAMES: readonly LayerName[] = [
  "fastSpikes",
  "mediumOscillation",
  "spikeTrains",
  "slowWaves",
  "depolarisation",
];

const SPEED_FAST = 0.2;
const SPEED_INTERMEDIATE = 0.02;
const SPEED_SLOW = 0.005;

// Amplitudes for spike trains and slow waves, and the spike-train rate, are
// not given in the paper; these are placeholders.
export const DEFAULT_LAYERS: LayerOptions = {
  // The only sub-second timescale. 1.2 Hz is the paper's figure, which its
  // 1 sample/s data cannot actually resolve (see "Timescales" in CLAUDE.md).
  fastSpikes: { amplitudeMv: 0.4, rateHz: 1.2, widthMs: 150, speedMmPerS: SPEED_FAST },
  mediumOscillation: { amplitudeMv: 0.25, periodMs: 80 * MINUTE, speedMmPerS: SPEED_INTERMEDIATE },
  spikeTrains: {
    amplitudeMv: 0.15,
    minSpikes: 5,
    maxSpikes: 7,
    minSpikeMs: 0.6 * HOUR,
    maxSpikeMs: 0.8 * HOUR,
    intervalMs: 12 * HOUR,
    probability: 0.5,
    speedMmPerS: SPEED_INTERMEDIATE,
  },
  slowWaves: { amplitudeMv: 2, periodMs: 4.2 * HOUR, speedMmPerS: SPEED_SLOW },
  depolarisation: {
    peakMv: 30,
    troughMv: -31,
    riseMs: 6.2 * HOUR,
    fallMs: 1.3 * HOUR,
    refractoryMs: 2.8 * HOUR,
    meanIntervalMs: 18 * HOUR,
    speedMmPerS: SPEED_SLOW,
  },
};

const LAYER_ID: Record<LayerName, number> = {
  fastSpikes: 1,
  mediumOscillation: 2,
  spikeTrains: 3,
  slowWaves: 4,
  depolarisation: 5,
};

/** 0 → 1 with zero slope at both ends. */
const ease = (u: number): number => (1 - Math.cos(Math.PI * u)) / 2;

const SPIKE_BUCKET_MS = 1_000;

export function fastSpikes(o: FastSpikesOptions, seed: number): LayerFn {
  const reach = Math.ceil((5 * o.widthMs) / SPIKE_BUCKET_MS);
  const lambda = (o.rateHz * SPIKE_BUCKET_MS) / 1_000;
  return (t) => {
    const b0 = Math.floor(t / SPIKE_BUCKET_MS);
    let v = 0;
    for (let b = b0 - reach; b <= b0 + reach; b++) {
      const r = rng(hash(seed, LAYER_ID.fastSpikes, b));
      const n = poisson(r, lambda);
      for (let i = 0; i < n; i++) {
        const d = (t - (b + r()) * SPIKE_BUCKET_MS) / o.widthMs;
        // Overlapping pulses merge rather than stack, so the layer peaks at amplitudeMv.
        v = Math.max(v, o.amplitudeMv * Math.exp(-0.5 * d * d));
      }
    }
    return v;
  };
}

/** Sinusoid whose phase wanders slowly so successive cycles differ in length. */
function quasiPeriodic(o: OscillationOptions, seed: number, layerId: number): LayerFn {
  const r = rng(hash(seed, layerId));
  const phase = r() * 2 * Math.PI;
  const w1 = r() * 2 * Math.PI;
  const w2 = r() * 2 * Math.PI;
  return (t) => {
    const x = (2 * Math.PI * t) / o.periodMs;
    const wander = 0.6 * Math.sin(x / 5.3 + w1) + 0.4 * Math.sin(x / 11.7 + w2);
    return o.amplitudeMv * Math.sin(x + phase + wander);
  };
}

export const mediumOscillation = (o: OscillationOptions, seed: number): LayerFn =>
  quasiPeriodic(o, seed, LAYER_ID.mediumOscillation);

export const slowWaves = (o: OscillationOptions, seed: number): LayerFn =>
  quasiPeriodic(o, seed, LAYER_ID.slowWaves);

export function spikeTrains(o: SpikeTrainOptions, seed: number): LayerFn {
  return (t) => {
    const b = Math.floor(t / o.intervalMs);
    const r = rng(hash(seed, LAYER_ID.spikeTrains, b));
    if (r() >= o.probability) return 0;
    const n = o.minSpikes + Math.floor(r() * (o.maxSpikes - o.minSpikes + 1));
    const durations = Array.from({ length: n }, () => o.minSpikeMs + r() * (o.maxSpikeMs - o.minSpikeMs));
    const total = durations.reduce((a, d) => a + d, 0);
    let s = t - (b * o.intervalMs + r() * (o.intervalMs - total));
    if (s < 0) return 0;
    for (const d of durations) {
      if (s < d) return o.amplitudeMv * Math.sin((Math.PI * s) / d) ** 2;
      s -= d;
    }
    return 0;
  };
}

/**
 * One event per mean interval, at a random offset: rise 0 → peak, fall
 * peak → trough, then recover trough → 0 during the refractory period.
 */
export function depolarisation(o: DepolarisationOptions, seed: number): LayerFn {
  const total = o.riseMs + o.fallMs + o.refractoryMs;
  return (t) => {
    const b = Math.floor(t / o.meanIntervalMs);
    const r = rng(hash(seed, LAYER_ID.depolarisation, b));
    const s = t - (b * o.meanIntervalMs + r() * (o.meanIntervalMs - total));
    if (s < 0 || s >= total) return 0;
    if (s < o.riseMs) return o.peakMv * ease(s / o.riseMs);
    if (s < o.riseMs + o.fallMs) {
      return o.peakMv + (o.troughMv - o.peakMv) * ease((s - o.riseMs) / o.fallMs);
    }
    return o.troughMv * (1 - ease((s - o.riseMs - o.fallMs) / o.refractoryMs));
  };
}

export const LAYER_FACTORIES: { [K in LayerName]: (o: LayerOptions[K], seed: number) => LayerFn } = {
  fastSpikes,
  mediumOscillation,
  spikeTrains,
  slowWaves,
  depolarisation,
};
