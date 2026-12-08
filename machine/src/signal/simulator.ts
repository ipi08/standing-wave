// BatterySimulator: stands in for the live boards. Each battery sits at a
// steady level (~550 mV, the b channels ~10 mV higher), wanders smoothly by a
// few mV over seconds on its own, jumps briefly at random board spikes, and
// reports a board activity, as the recorded batteries do. For mock situations
// it can start elsewhere (levelMv) and drift each battery slowly (mvPerHour),
// which the recordings have not shown yet. Emits readings at a
// fixed interval of signal time, however much `speed` compresses it. Must stay
// deterministic for a given seed; no Math.random, no hardware, no app settings.
import { hash, rng } from "./random.js";
import { HOUR, MAX_CHANNELS, SECOND, type Frame, type SignalSource } from "./types.js";

export type SimulatorOptions = {
  /** 1–16, default 4. */
  channels?: number;
  seed?: number;
  /** Time compression: simulated ms per wall-clock ms. Default 1. */
  speed?: number;
  /** Wall-clock ms between timer ticks. Default 50. */
  tickMs?: number;
  /** Signal time between readings, whatever the speed. Default 50 (20 readings per second). */
  readingIntervalMs?: number;
  /** Simulated time of the first frame. Default 0. */
  startMs?: number;
  /** Where the a channels sit at time 0, in mV (the b channels ~10 mV higher). Default 550, as recorded. */
  levelMv?: number;
  /** How fast each battery drifts, mV an hour (falling below 0); the list repeats across batteries. Default [0]: steady, as recorded. */
  mvPerHour?: readonly number[];
};

export type SimulatorConfig = Required<SimulatorOptions>;

// What the recorded batteries do (Nov 2026 recordings, 7 batteries).
const LEVEL_MV = 550;
/** The b channels of a board read this much higher. */
const B_CHANNEL_OFFSET_MV = 10;
/** Standard deviation of the wander. */
const WANDER_MV = 2;
/** The wander is a sum of slow sine waves with periods in this range. */
const WANDER_PERIODS_MS = [15 * SECOND, 4 * 60 * SECOND] as const;
const WANDER_WAVES = 12;
const BOARD_SPIKES_PER_MINUTE = 4.5;
/** A board spike: a jump of this size, fading over SPIKE_MS. */
const SPIKE_MV = 4;
const SPIKE_MS = 300;
const ACTIVITY = 0.2;
const ACTIVITY_SWING = 0.1;

const WANDER_ID = 1;
const SPIKE_ID = 2;
const LEVEL_ID = 3;

function requirePositive(name: string, value: number): void {
  if (!Number.isFinite(value) || value <= 0) throw new RangeError(`${name} must be a positive number, got ${value}`);
}

export function resolveSimulatorOptions(options: SimulatorOptions = {}): SimulatorConfig {
  const config: SimulatorConfig = {
    channels: options.channels ?? 4,
    seed: options.seed ?? 1,
    speed: options.speed ?? 1,
    tickMs: options.tickMs ?? 50,
    readingIntervalMs: options.readingIntervalMs ?? 50,
    startMs: options.startMs ?? 0,
    levelMv: options.levelMv ?? LEVEL_MV,
    mvPerHour: options.mvPerHour ?? [0],
  };
  if (!Number.isInteger(config.channels) || config.channels < 1 || config.channels > MAX_CHANNELS) {
    throw new RangeError(`channels must be an integer 1–${MAX_CHANNELS}, got ${config.channels}`);
  }
  requirePositive("speed", config.speed);
  requirePositive("tickMs", config.tickMs);
  requirePositive("readingIntervalMs", config.readingIntervalMs);
  if (!Number.isFinite(config.startMs)) throw new RangeError("startMs must be finite");
  if (!Number.isFinite(config.levelMv)) throw new RangeError("levelMv must be finite");
  if (config.mvPerHour.length === 0 || !config.mvPerHour.every(Number.isFinite))
    throw new RangeError(`mvPerHour must list at least one finite rate, got [${config.mvPerHour.join(", ")}]`);
  return config;
}

type Wave = { periodMs: number; phase: number };

export class BatterySimulator implements SignalSource {
  readonly config: SimulatorConfig;
  private readonly levels: number[];
  /** Per channel: the waves its wander is made of, and the activity's own (slower) wander. */
  private readonly waves: Wave[][];
  private readonly listeners: ((f: Frame) => void)[] = [];
  private timer: ReturnType<typeof setInterval> | undefined;
  private tick = 0;
  private nextReading = 0;

  constructor(options: SimulatorOptions = {}) {
    this.config = resolveSimulatorOptions(options);
    const { seed, channels } = this.config;
    const [shortest, longest] = WANDER_PERIODS_MS;
    this.levels = Array.from({ length: channels }, (_, k) => {
      const random = rng(hash(seed, LEVEL_ID, k));
      return this.config.levelMv + (k % 2) * B_CHANNEL_OFFSET_MV + (random() - 0.5) * 2;
    });
    this.waves = Array.from({ length: channels }, (_, k) => {
      const random = rng(hash(seed, WANDER_ID, k));
      // Periods spread evenly on a log scale, so every timescale in the range wanders a little.
      return Array.from({ length: WANDER_WAVES }, () => ({
        periodMs: shortest * (longest / shortest) ** random(),
        phase: random() * 2 * Math.PI,
      }));
    });
  }

  /** Every battery's voltage (mV) at signal time `t`; the same for the same seed and time. */
  sampleAt(t: number): number[] {
    return this.levels.map((level, k) => {
      const waves = this.waves[k] ?? [];
      // Each of n waves of amplitude a has variance a²/2, so a = SD × √(2/n).
      const amplitude = WANDER_MV * Math.sqrt(2 / waves.length);
      const wander = waves.reduce((sum, { periodMs, phase }) => sum + amplitude * Math.sin((2 * Math.PI * t) / periodMs + phase), 0);
      const spikes = this.boardSpikeTimes(k, t - SPIKE_MS, t).reduce(
        (sum, at) => sum + SPIKE_MV * (1 - (t - at) / SPIKE_MS),
        0,
      );
      const drift = ((this.config.mvPerHour[k % this.config.mvPerHour.length] ?? 0) * t) / HOUR;
      return level + drift + wander + spikes;
    });
  }

  /** Each battery's board activity (0-1) at signal time `t`. */
  activityAt(t: number): number[] {
    return this.waves.map((waves) => {
      const first = waves[0] ?? { periodMs: 1, phase: 0 };
      return ACTIVITY + ACTIVITY_SWING * Math.sin((2 * Math.PI * t) / (4 * first.periodMs) + first.phase);
    });
  }

  /** When channel `k`'s board spikes in (fromMs, toMs]: at most one per second, at a random moment in it. */
  boardSpikeTimes(k: number, fromMs: number, toMs: number): number[] {
    const times: number[] = [];
    for (let second = Math.floor(fromMs / SECOND); second <= Math.floor(toMs / SECOND); second++) {
      const random = rng(hash(this.config.seed, SPIKE_ID, k, second));
      if (random() >= BOARD_SPIKES_PER_MINUTE / 60) continue;
      const at = second * SECOND + Math.floor(random() * SECOND);
      if (at > fromMs && at <= toMs) times.push(at);
    }
    return times;
  }

  boardSpikesBetween(k: number, fromMs: number, toMs: number): number {
    return this.boardSpikeTimes(k, fromMs, toMs).length;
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
      const frame: Frame = {
        t,
        channels: this.sampleAt(t),
        activity: this.activityAt(t),
        spikes: this.levels.map((_, k) => this.boardSpikesBetween(k, t - readingIntervalMs, t)),
      };
      for (const cb of this.listeners) cb(frame);
    }
  }
}
