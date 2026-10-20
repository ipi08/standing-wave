// FeatureExtractor: turns raw Frames into the six 0–1 features (level, slope,
// activity, spikeRate, travel, eventPhase), and resolveFeatureOptions for
// checking options. All windows are in simulated time, so they scale with
// `speed`. Must stay engine-agnostic: no engine, OSC or I/O imports.
import { HOUR, type Frame } from "../signal/index.js";
import {
  clampBetween0And1,
  estimateLag,
  normaliseMagnitude,
  normaliseRange,
  normaliseSigned,
} from "./helpers.js";
import {
  EventTracker,
  RollingRange,
  RunningAverage,
  RunningStats,
  SpikeCounter,
  TimeBucketAverager,
} from "./state/index.js";
import {
  DEFAULT_FEATURE_OPTIONS,
  type FeatureOptions,
  type FeatureOptionsInput,
  type FeatureVector,
  type RawFeatures,
  type ScaledFeatureName,
} from "./types.js";

const SCALED_FEATURES: readonly ScaledFeatureName[] = ["level", "slope", "activity", "spikeRate", "travel"];

function requirePositive(name: string, value: number): void {
  if (!Number.isFinite(value) || value <= 0) {
    throw new RangeError(`${name} must be a positive number, got ${value}`);
  }
}

export function resolveFeatureOptions(input: FeatureOptionsInput = {}): FeatureOptions {
  const options: FeatureOptions = {
    ...DEFAULT_FEATURE_OPTIONS,
    ...input,
    floors: { ...DEFAULT_FEATURE_OPTIONS.floors, ...input.floors },
  };
  for (const [name, value] of Object.entries(options)) {
    if (typeof value === "number" && name !== "travelMinSimilarity") requirePositive(name, value);
  }
  for (const [name, value] of Object.entries(options.floors)) requirePositive(`floors.${name}`, value);

  if (options.slopeLongMemoryMs <= options.slopeShortMemoryMs) {
    throw new RangeError("slopeLongMemoryMs must be greater than slopeShortMemoryMs");
  }
  if (options.travelBucketMs > options.travelMaxLagMs) {
    throw new RangeError("travelBucketMs must not exceed travelMaxLagMs");
  }
  if (2 * options.travelMaxLagMs >= options.travelWindowMs) {
    throw new RangeError("travelWindowMs must exceed 2 × travelMaxLagMs");
  }
  if (!(options.travelMinSimilarity >= -1 && options.travelMinSimilarity <= 1)) {
    throw new RangeError("travelMinSimilarity must be in [-1, 1]");
  }
  if (options.eventOnsetMv >= options.eventPeakMv) {
    throw new RangeError("eventOnsetMv must be below eventPeakMv");
  }
  return options;
}

const average = (values: readonly number[]): number =>
  values.reduce((sum, value) => sum + value, 0) / values.length;

/** Per-channel trackers, created when the first frame reveals the channel count. */
type ChannelTrackers = {
  count: number;
  fluctuation: RunningStats[];
  spikes: SpikeCounter[];
  history: TimeBucketAverager;
};

export class FeatureExtractor {
  readonly options: FeatureOptions;
  private channels: ChannelTrackers | undefined;
  private previousTimeMs: number | undefined;
  private readonly slopeShortAverage: RunningAverage;
  private readonly slopeLongAverage: RunningAverage;
  private readonly event: EventTracker;
  private travel = 0;
  private readonly windowRanges: Record<ScaledFeatureName, RollingRange>;
  private latestRaw: RawFeatures = { level: 0, slope: 0, activity: 0, spikeRate: 0, travel: 0, eventPhase: 0 };

  constructor(options: FeatureOptionsInput = {}) {
    this.options = resolveFeatureOptions(options);
    const { slopeShortMemoryMs, slopeLongMemoryMs, normalisationWindowMs } = this.options;
    this.slopeShortAverage = new RunningAverage(slopeShortMemoryMs);
    this.slopeLongAverage = new RunningAverage(slopeLongMemoryMs);
    this.event = new EventTracker(this.options);
    const range = (): RollingRange => new RollingRange(normalisationWindowMs);
    this.windowRanges = { level: range(), slope: range(), activity: range(), spikeRate: range(), travel: range() };
  }

  /** Raw values (physical units) behind the most recent feature vector. */
  get raw(): RawFeatures {
    return { ...this.latestRaw };
  }

  extractFeatures(frame: Frame): FeatureVector {
    const { t: timeMs, channels: readings } = frame;
    const channels = this.channelTrackers(readings.length);
    this.checkFrame(timeMs, readings, channels.count);
    const elapsedMs = this.previousTimeMs === undefined ? 0 : timeMs - this.previousTimeMs;
    this.previousTimeMs = timeMs;

    const channelAverage = average(readings);
    const { levelMv, phase } = this.event.add(timeMs, elapsedMs, channelAverage);

    // A short-memory average follows the signal closely and a long-memory one
    // lags further behind. On a steady ramp the gap between them is exactly
    // slope × (difference in memory), so dividing gives the slope without
    // storing any history.
    const { slopeShortMemoryMs, slopeLongMemoryMs } = this.options;
    const gapMv =
      this.slopeShortAverage.add(elapsedMs, channelAverage) - this.slopeLongAverage.add(elapsedMs, channelAverage);
    const slope = gapMv / ((slopeLongMemoryMs - slopeShortMemoryMs) / HOUR);

    const activity = average(
      readings.map((reading, channel) => {
        const stats = channels.fluctuation[channel];
        stats?.add(elapsedMs, reading);
        return stats?.standardDeviation ?? 0;
      }),
    );
    const spikeRate = average(
      readings.map((reading, channel) => channels.spikes[channel]?.add(timeMs, elapsedMs, reading) ?? 0),
    );
    // Travel is only recomputed when a new time bucket completes (once per
    // simulated minute by default); comparing histories is the costly part.
    if (channels.history.add(timeMs, readings)) this.travel = this.travelFrom(channels.history.history);

    this.latestRaw = { level: levelMv, slope, activity, spikeRate, travel: this.travel, eventPhase: phase };
    return this.scale(timeMs, this.latestRaw);
  }

  private channelTrackers(count: number): ChannelTrackers {
    if (this.channels !== undefined) return this.channels;
    const { activityMemoryMs, spikeThresholdMemoryMs, spikeWindowMs, travelBucketMs, travelWindowMs } =
      this.options;
    this.channels = {
      count,
      fluctuation: Array.from({ length: count }, () => new RunningStats(activityMemoryMs)),
      spikes: Array.from({ length: count }, () => new SpikeCounter(spikeThresholdMemoryMs, spikeWindowMs)),
      history: new TimeBucketAverager(count, travelBucketMs, Math.round(travelWindowMs / travelBucketMs)),
    };
    return this.channels;
  }

  private checkFrame(timeMs: number, readings: readonly number[], expectedChannels: number): void {
    if (readings.length !== expectedChannels) {
      throw new Error(`Frame has ${readings.length} channels, expected ${expectedChannels}`);
    }
    if (!readings.every(Number.isFinite) || !Number.isFinite(timeMs)) {
      throw new Error(`Frame at t=${timeMs} has non-finite values`);
    }
    if (this.previousTimeMs !== undefined && timeMs <= this.previousTimeMs) {
      throw new Error(`Frame time must increase (${timeMs} after ${this.previousTimeMs})`);
    }
  }

  /** Average delay between neighbouring channels, as a fraction of the longest delay searched. */
  private travelFrom(history: readonly number[][]): number {
    const { travelMaxLagMs, travelBucketMs, travelMinSimilarity } = this.options;
    const maxLagBuckets = Math.round(travelMaxLagMs / travelBucketMs);
    const bucketsSoFar = history[0]?.length ?? 0;
    // Need more than twice the longest lag so every lag still leaves a usable overlap.
    if (history.length < 2 || bucketsSoFar <= 2 * maxLagBuckets) return 0;

    const lags: number[] = [];
    for (let channel = 0; channel + 1 < history.length; channel++) {
      lags.push(
        estimateLag(history[channel] ?? [], history[channel + 1] ?? [], maxLagBuckets, travelMinSimilarity),
      );
    }
    return average(lags) / maxLagBuckets;
  }

  private scale(timeMs: number, raw: RawFeatures): FeatureVector {
    const { floors } = this.options;
    const ranges = this.windowRanges;
    for (const name of SCALED_FEATURES) ranges[name].add(timeMs, raw[name]);
    return [
      normaliseRange(raw.level, ranges.level.min, ranges.level.max, floors.level),
      normaliseSigned(raw.slope, ranges.slope.largestMagnitude, floors.slope),
      normaliseMagnitude(raw.activity, ranges.activity.min, ranges.activity.max, floors.activity),
      normaliseMagnitude(raw.spikeRate, ranges.spikeRate.min, ranges.spikeRate.max, floors.spikeRate),
      normaliseSigned(raw.travel, ranges.travel.largestMagnitude, floors.travel),
      clampBetween0And1(raw.eventPhase),
    ];
  }
}
