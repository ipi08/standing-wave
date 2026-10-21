// The engine's settings, in one place: how often the input is read, what is
// measured and how often, how often results are sent on, and the network
// ports. Change these to measure a different electrical source.
// Plain values only: no logic, no I/O, no engine imports.
import type { LargeEventSettings, Measurement } from "./measurements/types.js";
import { HOUR, MINUTE, SECOND } from "./signal/types.js";

// ---- READINGS -------------------------------------------------------------------
// Units throughout: `Ms` = milliseconds of signal time (which `--speed`
// compresses), `Mv` = millivolts.

/** Time between readings: 50 ms = 20 readings per second of signal time. */
export const READING_INTERVAL_MS = 50;

// ---- MEASUREMENTS ---------------------------------------------------------------

/**
 * Large depolarisations in moss: a ~6 h rise to ~+30 mV, a fast fall to
 * ~-31 mV, ~3 h recovery, about every 18 h. Used by two measurements below.
 */
export const MOSS_LARGE_EVENTS: LargeEventSettings = {
  baselineMemoryMs: 24 * HOUR,
  onsetMv: 10,
  turningPointMv: 5,
  peakMv: 30,
  riseMs: 6.2 * HOUR,
  fallMs: 1.3 * HOUR,
  refractoryMs: 2.8 * HOUR,
  abandonRiseAfter: 3,
};

/** Every scaled measurement is stretched against its range over the last half day. */
const SCALE_OVER_MS = 12 * HOUR;

/**
 * What is measured, one number each, sent on in this order. Each entry's
 * `type` picks the calculation (see Measurement in measurements/types.ts for
 * what each type gives), `everyMs` how often it listens (0 = every reading),
 * and `scale` whether it is stretched to 0-1. Add, remove or reorder entries
 * freely; whatever receives the numbers (e.g. a Wekinator project) must then
 * expect the new count and order. Values are first guesses for moss, to be
 * tuned on real recordings.
 */
export const MEASUREMENTS: Measurement[] = [
  // Height above baseline; hours to a day.
  { type: "aboveBaseline", everyMs: SECOND, ...MOSS_LARGE_EVENTS, scale: { overMs: SCALE_OVER_MS, minimumRange: 0.5 } },
  // Rising or falling; minutes.
  {
    type: "change",
    everyMs: SECOND,
    shortMemoryMs: 5 * MINUTE,
    longMemoryMs: 20 * MINUTE,
    scale: { overMs: SCALE_OVER_MS, minimumRange: 0.1 },
  },
  // Fluctuation; about five minutes.
  { type: "spread", everyMs: SECOND, memoryMs: 5 * MINUTE, scale: { overMs: SCALE_OVER_MS, minimumRange: 0.02 } },
  // Spikes on the once-a-second view; about ten minutes.
  {
    type: "crossings",
    everyMs: SECOND,
    thresholdMemoryMs: 30 * MINUTE,
    windowMs: 10 * MINUTE,
    scale: { overMs: SCALE_OVER_MS, minimumRange: 0.5 / 60 },
  },
  // Which way activity travels across the electrodes; hours.
  {
    type: "lag",
    everyMs: SECOND,
    bucketMs: MINUTE,
    windowMs: 6 * HOUR,
    maxLagMs: 90 * MINUTE,
    minSimilarity: 0.5,
    scale: { overMs: SCALE_OVER_MS, minimumRange: 0.1 },
  },
  // How far through a large depolarisation; about ten hours. Already 0-1.
  { type: "eventPhase", everyMs: SECOND, ...MOSS_LARGE_EVENTS },
  // Sub-second spikes, on every reading; seconds. Needs fast readings.
  {
    type: "crossings",
    everyMs: 0,
    thresholdMemoryMs: 10 * SECOND,
    windowMs: 10 * SECOND,
    scale: { overMs: SCALE_OVER_MS, minimumRange: 0.2 },
  },
];

export const N_MEASUREMENTS = MEASUREMENTS.length;

// ---- SENDING ON -----------------------------------------------------------------

/** How many times a second the latest measurements are sent to the learning engine. */
export const SEND_RATE_HZ = 20;

export const N_OUTPUTS = 6;

// ---- NETWORK --------------------------------------------------------------------

/** Everything runs on one machine; OSC never leaves localhost. */
export const OSC_HOST = "127.0.0.1";
export const WEKINATOR_IN_PORT = 6448;
export const WEKINATOR_OUT_PORT = 12000;
export const SUPERCOLLIDER_PORT = 57120;
/** moss.scd reports back here: /moss/alive, once per interval, carrying how many /moss/params it received. */
export const SUPERCOLLIDER_HEARTBEAT_PORT = 57140;
export const SUPERCOLLIDER_HEARTBEAT_INTERVAL_MS = 1_000;
