// Types for measuring a signal: the Measurement settings object (one per entry
// in a measurement list, e.g. `channelMeasurements` in config.ts; `type` says
// which calculation it runs) and the Reading a measurement hears each time it
// listens. Types only; no runtime code.

/** Stretches a measurement to 0-1 against its smallest and largest value over the last `overMs`. */
export type Scale = {
  overMs: number;
  /** Smallest range it is stretched over, in the measurement's own units, so a near-silent input stays near neutral. */
  minimumRange: number;
};

type EveryMeasurement = {
  /** A plain name for what it measures (e.g. "stirred up now"), used to describe situations in training plans. */
  name?: string;
  /** Listens at most once per this much signal time, hearing the readings in between averaged; 0 = every reading. */
  everyMs: number;
  /** Leave out to pass the measurement on in its own units. */
  scale?: Scale;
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
 */
export type Measurement = EveryMeasurement &
  (
    | { type: "change"; shortMemoryMs: number; longMemoryMs: number }
    | { type: "spread"; memoryMs: number }
    | { type: "crossings"; thresholdMemoryMs: number; windowMs: number }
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
