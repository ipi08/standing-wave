// Pure helper functions for measurements: clamping, averaging, the smoothing
// weight used by the running averages, and the two ways of scaling to 0-1.
// Pure functions only; no state, timers or I/O.

export const clampBetween0And1 = (value: number): number =>
  Math.min(1, Math.max(0, value));

/**
 * How much a running average should move towards a new value that arrived
 * `elapsedMs` after the previous one. Depends on elapsed time rather than a
 * frame count, so averages behave the same at any frame rate or `speed`.
 */
export const smoothingWeight = (elapsedMs: number, memoryMs: number): number =>
  1 - Math.exp(-elapsedMs / memoryMs);

/** For quantities where 0 means "none": scales within the window's range, and 0 stays 0 while the range is small. */
export function normaliseMagnitude(
  value: number,
  windowMin: number,
  windowMax: number,
  minimumSpan: number,
): number {
  return clampBetween0And1(
    (value - windowMin) / Math.max(windowMax - windowMin, minimumSpan),
  );
}

/** For signed quantities: 0 maps to 0.5, the largest magnitude seen maps to 0 or 1. */
export function normaliseSigned(
  value: number,
  largestMagnitude: number,
  minimumSpan: number,
): number {
  return clampBetween0And1(
    0.5 + (0.5 * value) / Math.max(largestMagnitude, minimumSpan),
  );
}

export const averageOf = (values: readonly number[]): number =>
  values.reduce((sum, value) => sum + value, 0) / values.length;
