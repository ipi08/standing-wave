// Fixed stand-in for constants.ts in every test (swapped in by setup.ts), so
// tests check the code, never the configuration: editing constants.ts cannot
// make a test fail. Exports everything constants.ts exports, plus names for
// the moss measurements whose known answers the tests check. Test-only.
import type { LargeEventSettings, Measurement } from "../measurements/types.js";
import { HOUR, MINUTE, SECOND } from "../signal/types.js";

export const READING_INTERVAL_MS = 50;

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

const overHalfADay = (minimumRange: number) => ({ overMs: 12 * HOUR, minimumRange });

/** The six slow moss measurements, with the settings the known answers were worked out for. */
export const MOSS_SLOW_MEASUREMENTS: Measurement[] = [
  { type: "aboveBaseline", everyMs: SECOND, ...MOSS_LARGE_EVENTS, scale: overHalfADay(0.5) },
  { type: "change", everyMs: SECOND, shortMemoryMs: 5 * MINUTE, longMemoryMs: 20 * MINUTE, scale: overHalfADay(0.1) },
  { type: "spread", everyMs: SECOND, memoryMs: 5 * MINUTE, scale: overHalfADay(0.02) },
  {
    type: "crossings",
    everyMs: SECOND,
    thresholdMemoryMs: 30 * MINUTE,
    windowMs: 10 * MINUTE,
    scale: overHalfADay(0.5 / 60),
  },
  {
    type: "lag",
    everyMs: SECOND,
    bucketMs: MINUTE,
    windowMs: 6 * HOUR,
    maxLagMs: 90 * MINUTE,
    minSimilarity: 0.5,
    scale: overHalfADay(0.1),
  },
  { type: "eventPhase", everyMs: SECOND, ...MOSS_LARGE_EVENTS },
];

/** Positions in MOSS_SLOW_MEASUREMENTS, so tests read by name rather than number. */
export const MOSS = { aboveBaseline: 0, change: 1, spread: 2, crossings: 3, lag: 4, eventPhase: 5 } as const;

/** Sub-second crossings, listening to every reading. */
export const FAST_CROSSINGS: Measurement = {
  type: "crossings",
  everyMs: 0,
  thresholdMemoryMs: 10 * SECOND,
  windowMs: 10 * SECOND,
  scale: overHalfADay(0.2),
};

export const MEASUREMENTS: Measurement[] = [...MOSS_SLOW_MEASUREMENTS, FAST_CROSSINGS];
export const N_MEASUREMENTS = MEASUREMENTS.length;

export const SEND_RATE_HZ = 20;
export const N_OUTPUTS = 6;

export const OSC_HOST = "127.0.0.1";
export const WEKINATOR_IN_PORT = 6448;
export const WEKINATOR_OUT_PORT = 12000;
export const SUPERCOLLIDER_PORT = 57120;
export const SUPERCOLLIDER_HEARTBEAT_PORT = 57140;
export const SUPERCOLLIDER_HEARTBEAT_INTERVAL_MS = 1_000;
