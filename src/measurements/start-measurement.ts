// startMeasurement: takes one Measurement and sets up everything it needs:
// listening at its own rate, its calculation, and optional scaling to 0-1.
// checkMeasurement names any unusable setting (called when config loads).
// The only place a measurement `type` is turned into maths. No timers or I/O.
import { HOUR } from "../signal/index.js";
import {
  CrossingCounter,
  EventTracker,
  IntervalAverager,
  RollingRange,
  RunningAverage,
  RunningStats,
  TimeBucketAverager,
} from "./calculations/index.js";
import { averageOf, estimateLag, normaliseMagnitude, normaliseRange, normaliseSigned } from "./helpers.js";
import type { Measurement, Reading } from "./types.js";

export type RunningMeasurement = {
  /** Hands it one reading per channel; it listens only when its interval has passed. */
  add(timeMs: number, channels: readonly number[]): void;
  /** Latest value in the measurement's own units. */
  readonly raw: number;
  /** Latest value, scaled to 0-1 if the measurement has `scale`, otherwise the same as `raw`. */
  readonly value: number;
};

/** Expects a measurement that has passed checkMeasurement. */
export function startMeasurement(measurement: Measurement): RunningMeasurement {
  const listener = new IntervalAverager(measurement.everyMs);
  const calculate = startCalculation(measurement);
  const scale = startScaling(measurement);
  let raw = 0;
  let value = 0;
  return {
    add(timeMs, channels) {
      const reading = listener.add(timeMs, channels);
      if (reading !== undefined) raw = calculate(reading);
      value = scale(timeMs, raw);
    },
    get raw() {
      return raw;
    },
    get value() {
      return value;
    },
  };
}

/**
 * How readings from several channels become one number. Every type except
 * `lag` uses it: aboveBaseline, eventPhase and change combine the readings
 * first, then measure; spread and crossings measure each channel, then
 * combine the results. ChannelMeasurer uses it too, for its group values and
 * "vs others" comparisons. This is the one place to change (or turn into a
 * setting) to use e.g. the median or the highest channel instead.
 */
export const acrossChannels = averageOf;

/** Returns a function that takes a reading and gives the measurement's latest value in its own units. */
function startCalculation(measurement: Measurement): (reading: Reading) => number {
  switch (measurement.type) {
    case "aboveBaseline": {
      const events = new EventTracker(measurement);
      return (reading) => events.add(reading.timeMs, reading.elapsedMs, acrossChannels(reading.channels)).levelMv;
    }
    case "eventPhase": {
      const events = new EventTracker(measurement);
      return (reading) => events.add(reading.timeMs, reading.elapsedMs, acrossChannels(reading.channels)).phase;
    }
    case "change": {
      const { shortMemoryMs, longMemoryMs } = measurement;
      const shortView = new RunningAverage(shortMemoryMs);
      const longView = new RunningAverage(longMemoryMs);
      // A short-memory average follows the signal closely and a long-memory
      // one lags further behind. On a steady ramp the gap between them is
      // exactly the rate of change × (difference in memory), so dividing
      // gives the rate without storing any history.
      return (reading) => {
        const valueMv = acrossChannels(reading.channels);
        const gapMv = shortView.add(reading.elapsedMs, valueMv) - longView.add(reading.elapsedMs, valueMv);
        return gapMv / ((longMemoryMs - shortMemoryMs) / HOUR);
      };
    }
    case "spread": {
      const perChannel: RunningStats[] = [];
      return (reading) =>
        acrossChannels(
          reading.channels.map((value, channel) => {
            const stats = (perChannel[channel] ??= new RunningStats(measurement.memoryMs));
            stats.add(reading.elapsedMs, value);
            return stats.standardDeviation;
          }),
        );
    }
    case "crossings": {
      const perChannel: CrossingCounter[] = [];
      return (reading) =>
        acrossChannels(
          reading.channels.map((value, channel) =>
            (perChannel[channel] ??= new CrossingCounter(measurement.thresholdMemoryMs, measurement.windowMs)).add(
              reading.timeMs,
              reading.elapsedMs,
              value,
            ),
          ),
        );
    }
    case "lag": {
      const { bucketMs, windowMs, maxLagMs, minSimilarity } = measurement;
      const maxLagBuckets = Math.round(maxLagMs / bucketMs);
      let history: TimeBucketAverager | undefined;
      let fractionOfMaxLag = 0;
      return (reading) => {
        history ??= new TimeBucketAverager(reading.channels.length, bucketMs, Math.round(windowMs / bucketMs));
        // Comparing histories is the costly part, so only redo it when a bucket completes.
        if (!history.add(reading.timeMs, reading.channels)) return fractionOfMaxLag;
        const buckets = history.history;
        // Need more than twice the longest lag so every lag still leaves a usable overlap.
        if (buckets.length < 2 || (buckets[0]?.length ?? 0) <= 2 * maxLagBuckets) return fractionOfMaxLag;
        const lags: number[] = [];
        for (let channel = 0; channel + 1 < buckets.length; channel++) {
          lags.push(estimateLag(buckets[channel] ?? [], buckets[channel + 1] ?? [], maxLagBuckets, minSimilarity));
        }
        fractionOfMaxLag = averageOf(lags) / maxLagBuckets;
        return fractionOfMaxLag;
      };
    }
  }
}

/**
 * Returns a function from a raw value to its scaled value. How 0-1 is filled
 * depends on what the type measures:
 * - signed (change, lag): 0 stays 0.5, the largest swing either way -> 0 or 1
 * - amounts (spread, crossings): 0 stays 0
 * - levels (aboveBaseline, eventPhase): smallest -> 0, largest -> 1
 */
function startScaling(measurement: Measurement): (timeMs: number, raw: number) => number {
  const { scale } = measurement;
  if (scale === undefined) return (_, raw) => raw;
  const range = new RollingRange(scale.overMs);
  return (timeMs, raw) => {
    range.add(timeMs, raw);
    switch (measurement.type) {
      case "change":
      case "lag":
        return normaliseSigned(raw, range.largestMagnitude, scale.minimumRange);
      case "spread":
      case "crossings":
        return normaliseMagnitude(raw, range.min, range.max, scale.minimumRange);
      case "aboveBaseline":
      case "eventPhase":
        return normaliseRange(raw, range.min, range.max, scale.minimumRange);
    }
  };
}

/** Throws a RangeError naming the setting if a measurement cannot work. @param label e.g. "measurements[2]" */
export function checkMeasurement(measurement: Measurement, label: string): void {
  const fail = (setting: string, problem: string): never => {
    throw new RangeError(`${label}.${setting} ${problem}`);
  };
  for (const [setting, value] of Object.entries(measurement)) {
    if (typeof value !== "number") continue;
    if (setting === "everyMs") {
      if (!(value >= 0 && Number.isFinite(value))) fail(setting, `must be 0 or more, got ${value}`);
    } else if (setting === "minSimilarity") {
      if (!(value >= -1 && value <= 1)) fail(setting, `must be between -1 and 1, got ${value}`);
    } else if (!(value > 0 && Number.isFinite(value))) {
      fail(setting, `must be a positive number, got ${value}`);
    }
  }
  const { scale } = measurement;
  if (scale !== undefined) {
    if (!(scale.overMs > 0)) fail("scale.overMs", `must be a positive number, got ${scale.overMs}`);
    if (!(scale.minimumRange > 0)) fail("scale.minimumRange", `must be a positive number, got ${scale.minimumRange}`);
  }
  switch (measurement.type) {
    case "change":
      if (measurement.longMemoryMs <= measurement.shortMemoryMs) fail("longMemoryMs", "must be greater than shortMemoryMs");
      break;
    case "lag":
      if (measurement.bucketMs > measurement.maxLagMs) fail("bucketMs", "must not exceed maxLagMs");
      if (2 * measurement.maxLagMs >= measurement.windowMs) fail("windowMs", "must exceed 2 × maxLagMs");
      break;
    case "aboveBaseline":
    case "eventPhase":
      if (measurement.onsetMv >= measurement.peakMv) fail("onsetMv", "must be below peakMv");
      break;
  }
}
