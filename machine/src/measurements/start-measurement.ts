// startMeasurement: takes one Measurement and sets up everything it needs:
// listening at its own rate, its calculation, and optional scaling to 0-1.
// checkMeasurement names any unusable setting (called when config loads).
// The only place a measurement `type` is turned into maths. No timers or I/O.
import { HOUR } from "../signal/index.js";
import {
  CrossingCounter,
  IntervalAverager,
  RollingRange,
  RunningAverage,
  RunningStats,
} from "./calculations/index.js";
import { averageOf, normaliseMagnitude, normaliseSigned } from "./helpers.js";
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
 * How readings from several channels become one number. change and level combine the
 * readings first, then measure; spread and crossings measure each channel,
 * then combine the results. ChannelMeasurer uses it too, for its group values and
 * "vs others" comparisons. This is the one place to change (or turn into a
 * setting) to use e.g. the median or the highest channel instead.
 */
export const acrossChannels = averageOf;

/** Returns a function that takes a reading and gives the measurement's latest value in its own units. */
function startCalculation(measurement: Measurement): (reading: Reading) => number {
  switch (measurement.type) {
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
    case "level": {
      const average = new RunningAverage(measurement.memoryMs);
      return (reading) => average.add(reading.elapsedMs, acrossChannels(reading.channels));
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
  }
}

/**
 * Returns a function from a raw value to its scaled value. A fixed scale
 * places it between its two values. Against its own past, how 0-1 is filled
 * depends on what the type measures:
 * - signed (change): 0 stays 0.5, the largest swing either way -> 0 or 1
 * - amounts (spread, crossings, level): 0 stays 0
 */
function startScaling(measurement: Measurement): (timeMs: number, raw: number) => number {
  const { scale } = measurement;
  if (scale === undefined) return (_, raw) => raw;
  if ("between" in scale) {
    const [bottom, top] = scale.between;
    return (_, raw) => Math.min(1, Math.max(0, (raw - bottom) / (top - bottom)));
  }
  const range = new RollingRange(scale.overMs);
  return (timeMs, raw) => {
    range.add(timeMs, raw);
    switch (measurement.type) {
      case "change":
        return normaliseSigned(raw, range.largestMagnitude, scale.minimumRange);
      case "spread":
      case "crossings":
      case "level":
        return normaliseMagnitude(raw, range.min, range.max, scale.minimumRange);
    }
  };
}

/** Throws a RangeError naming the setting if a measurement cannot work. @param label e.g. "channelMeasurements[2]" */
export function checkMeasurement(measurement: Measurement, label: string): void {
  const fail = (setting: string, problem: string): never => {
    throw new RangeError(`${label}.${setting} ${problem}`);
  };
  for (const [setting, value] of Object.entries(measurement)) {
    if (typeof value !== "number" || setting === "neutral") continue;
    if (setting === "everyMs") {
      if (!(value >= 0 && Number.isFinite(value))) fail(setting, `must be 0 or more, got ${value}`);
    } else if (!(value > 0 && Number.isFinite(value))) {
      fail(setting, `must be a positive number, got ${value}`);
    }
  }
  const { scale } = measurement;
  if (scale !== undefined && "between" in scale) {
    const [bottom, top] = scale.between;
    if (!(Number.isFinite(bottom) && Number.isFinite(top) && top > bottom))
      fail("scale.between", `must be [bottom, top] with top above bottom, got [${scale.between.join(", ")}]`);
  } else if (scale !== undefined) {
    if (!(scale.overMs > 0)) fail("scale.overMs", `must be a positive number, got ${scale.overMs}`);
    if (!(scale.minimumRange > 0)) fail("scale.minimumRange", `must be a positive number, got ${scale.minimumRange}`);
  }
  if (measurement.neutral !== undefined && !Number.isFinite(measurement.neutral)) fail("neutral", `must be a number, got ${measurement.neutral}`);
  switch (measurement.type) {
    case "change":
      if (measurement.longMemoryMs <= measurement.shortMemoryMs) fail("longMemoryMs", "must be greater than shortMemoryMs");
      break;
  }
}
