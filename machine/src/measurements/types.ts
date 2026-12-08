// Types for measuring a signal: the Measurement settings object (one per entry
// in a measurement list, e.g. `channelMeasurements` in config.ts; `type` says
// which calculation it runs) and the Reading a measurement hears each time it
// listens. Types only; no runtime code.

/**
 * How a measurement is stretched to 0-1: against its own smallest and largest
 * value over the last `overMs` (so it says "more or less than lately"), or
 * between two fixed values in its own units (so it says where it is).
 */
export type Scale =
  | {
      overMs: number;
      /** Smallest range it is stretched over, in the measurement's own units, so a near-silent input stays near neutral. */
      minimumRange: number;
    }
  | {
      /** [bottom, top] in the measurement's own units: bottom -> 0, top -> 1, clamped. */
      between: [number, number];
    };

type EveryMeasurement = {
  /** A plain name for what it measures (e.g. "stirred up now"), used to describe situations in training plans. */
  name?: string;
  /** Listens at most once per this much signal time, hearing the readings in between averaged; 0 = every reading. */
  everyMs: number;
  /** Leave out to pass the measurement on in its own units. */
  scale?: Scale;
  /** Its value in an ordinary moment, where training situations leave it when they do not name it. Default: 0.5 for a scaled change (steady), otherwise 0. */
  neutral?: number;
};

/**
 * One measurement: which calculation (`type`), how often it listens, and that
 * calculation's settings.
 * - change: mV per hour, rising (+) or falling (-), from a short-memory
 *   average against a long-memory one
 * - spread: mV that each channel strays from its average (standard
 *   deviation), averaged across channels
 * - crossings: per second, rises more than one standard deviation above the
 *   recent average, averaged across channels
 * - level: mV, the voltage averaged over `memoryMs`, averaged across channels
 */
export type Measurement = EveryMeasurement &
  (
    | { type: "change"; shortMemoryMs: number; longMemoryMs: number }
    | { type: "spread"; memoryMs: number }
    | { type: "crossings"; thresholdMemoryMs: number; windowMs: number }
    | { type: "level"; memoryMs: number }
  );

/** What a measurement hears each time it listens: the readings since it last listened, averaged. */
export type Reading = {
  /** Signal time of the newest reading included. */
  timeMs: number;
  /** Signal time since the measurement last listened (0 the first time). */
  elapsedMs: number;
  /** One value per channel, in mV. */
  channels: readonly number[];
};
