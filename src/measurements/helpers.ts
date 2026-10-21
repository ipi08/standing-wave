// Pure helper functions for measurements: clamping, averaging, the smoothing
// weight used by the running averages, the three ways of scaling to 0-1, and
// estimateLag for finding the delay between two channels.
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

/**
 * Scales `value` so the window's minimum maps to 0 and its maximum to 1. If
 * the window's range is narrower than `minimumSpan`, the value is centred on
 * 0.5 instead, so tiny wobbles are not stretched to fill 0–1.
 */
export function normaliseRange(
  value: number,
  windowMin: number,
  windowMax: number,
  minimumSpan: number,
): number {
  const span = windowMax - windowMin;
  if (span < minimumSpan) {
    const middle = (windowMin + windowMax) / 2;
    return clampBetween0And1(0.5 + (value - middle) / minimumSpan);
  }
  return clampBetween0And1((value - windowMin) / span);
}

/** Like normaliseRange, for quantities where 0 means "none": 0 stays 0 while the range is small. */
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

/**
 * How closely `first[i]` and `second[i + lag]` move together, from -1
 * (mirror images) through 0 (unrelated) to 1 (same shape). Only the
 * overlapping part is compared. NaN if there is too little overlap or one side
 * is perfectly flat.
 */
function similarityAtLag(
  first: readonly number[],
  second: readonly number[],
  lag: number,
): number {
  const length = Math.min(first.length, second.length);
  const start = Math.max(0, -lag);
  const end = Math.min(length, length - lag);
  const overlap = end - start;
  if (overlap < 3) return NaN;

  let firstAverage = 0;
  let secondAverage = 0;
  for (let i = start; i < end; i++) {
    firstAverage += first[i] ?? 0;
    secondAverage += second[i + lag] ?? 0;
  }
  firstAverage /= overlap;
  secondAverage /= overlap;

  let movingTogether = 0;
  let firstSpread = 0;
  let secondSpread = 0;
  for (let i = start; i < end; i++) {
    const firstOffset = (first[i] ?? 0) - firstAverage;
    const secondOffset = (second[i + lag] ?? 0) - secondAverage;
    movingTogether += firstOffset * secondOffset;
    firstSpread += firstOffset * firstOffset;
    secondSpread += secondOffset * secondOffset;
  }
  return movingTogether / Math.sqrt(firstSpread * secondSpread);
}

/**
 * Finds how many samples `second` trails behind `first` (negative if it
 * leads), searching up to `maxLag` either way for the delay at which their
 * shapes match best. Ties go to the smaller delay. Returns 0 when even the
 * best match is less similar than `minSimilarity`.
 */
export function estimateLag(
  first: readonly number[],
  second: readonly number[],
  maxLag: number,
  minSimilarity: number,
): number {
  let bestSimilarity = -Infinity;
  let bestLag = 0;
  for (let size = 0; size <= maxLag; size++) {
    for (const lag of size === 0 ? [0] : [size, -size]) {
      const similarity = similarityAtLag(first, second, lag);
      // The small margin stops rounding error from preferring a longer lag on a tie.
      if (similarity > bestSimilarity + 1e-9) {
        bestSimilarity = similarity;
        bestLag = lag;
      }
    }
  }
  return bestSimilarity >= minSimilarity ? bestLag : 0;
}

export const averageOf = (values: readonly number[]): number =>
  values.reduce((sum, value) => sum + value, 0) / values.length;
