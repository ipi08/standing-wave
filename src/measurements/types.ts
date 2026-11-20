// Types for measuring a signal: the Measurement settings object (one per entry
// in the `measurements` list in config.ts; `type` says which calculation it runs) and the
// Reading a measurement hears each time it listens. Types only; no runtime code.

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

/** A large event: a slow rise to a peak, a fall below baseline, then recovery. */
export type LargeEventSettings = {
  /** How long the baseline remembers; it stops learning during an event. */
  baselineMemoryMs: number;
  /** Height above the baseline at which an event is detected. */
  onsetMv: number;
  /** How far the signal must move back from a peak or trough to count as turning. */
  turningPointMv: number;
  peakMv: number;
  riseMs: number;
  fallMs: number;
  refractoryMs: number;
  /** A rise lasting this many times longer than expected is a false alarm (a lasting step up). */
  abandonRiseAfter: number;
};

/**
 * One measurement: which calculation (`type`), how often it listens, and that
 * calculation's settings.
 * - aboveBaseline: mV above a baseline that pauses during large events
 * - eventPhase: 0-1 through a large event, 0 when none
 * - change: mV per hour, rising (+) or falling (-), from a short-memory
 *   average against a long-memory one
 * - spread: mV that each channel strays from its average (standard
 *   deviation), averaged across channels
 * - crossings: per second, rises more than one standard deviation above the
 *   recent average, averaged across channels
 * - lag: -1..1, which way activity moves across the channels, from the delay
 *   between neighbours as a fraction of `maxLagMs` (+ = towards higher channels)
 */
export type Measurement = EveryMeasurement &
  (
    | ({ type: "aboveBaseline" } & LargeEventSettings)
    | ({ type: "eventPhase" } & LargeEventSettings)
    | { type: "change"; shortMemoryMs: number; longMemoryMs: number }
    | { type: "spread"; memoryMs: number }
    | { type: "crossings"; thresholdMemoryMs: number; windowMs: number }
    | {
        type: "lag";
        /** Channels are averaged into buckets of this length before being compared. */
        bucketMs: number;
        windowMs: number;
        maxLagMs: number;
        /** -1..1: below this similarity a pair of channels counts as "no delay". */
        minSimilarity: number;
      }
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
