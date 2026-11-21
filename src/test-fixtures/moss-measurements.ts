// Test data: the slow measurements with the settings their known answers were
// worked out for (change, spread, crossings once a second) plus fast
// crossings. Tests pass these to the code directly; they are not the
// program's configuration. Test-only.
import type { Measurement } from "../measurements/types.js";
import { HOUR, MINUTE, SECOND } from "../signal/types.js";

const overHalfADay = (minimumRange: number) => ({ overMs: 12 * HOUR, minimumRange });

/** The slow measurements, with the settings the known answers were worked out for. */
export const MOSS_SLOW_MEASUREMENTS: Measurement[] = [
  { type: "change", everyMs: SECOND, shortMemoryMs: 5 * MINUTE, longMemoryMs: 20 * MINUTE, scale: overHalfADay(0.1) },
  { type: "spread", everyMs: SECOND, memoryMs: 5 * MINUTE, scale: overHalfADay(0.02) },
  {
    type: "crossings",
    everyMs: SECOND,
    thresholdMemoryMs: 30 * MINUTE,
    windowMs: 10 * MINUTE,
    scale: overHalfADay(0.5 / 60),
  },
];

/** Positions in MOSS_SLOW_MEASUREMENTS, so tests read by name rather than number. */
export const MOSS = { change: 0, spread: 1, crossings: 2 } as const;

/** Sub-second crossings, listening to every reading. */
export const FAST_CROSSINGS: Measurement = {
  type: "crossings",
  everyMs: 0,
  thresholdMemoryMs: 10 * SECOND,
  windowMs: 10 * SECOND,
  scale: overHalfADay(0.2),
};
