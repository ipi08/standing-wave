// RollingRange: the smallest and largest value seen over a sliding time
// window. Stores one min/max pair per bucket (a fixed slice of the window)
// rather than every value, so memory stays fixed however fast frames arrive.
// No timers or I/O.

type Bucket = { bucketNumber: number; min: number; max: number };

export class RollingRange {
  private readonly bucketMs: number;
  private readonly buckets: Bucket[] = [];

  /** @param bucketCount more buckets = old values drop out more precisely on time */
  constructor(
    windowMs: number,
    private readonly bucketCount = 48,
  ) {
    this.bucketMs = windowMs / bucketCount;
  }

  add(timeMs: number, value: number): void {
    const bucketNumber = Math.floor(timeMs / this.bucketMs);
    const newest = this.buckets.at(-1);
    if (newest?.bucketNumber === bucketNumber) {
      newest.min = Math.min(newest.min, value);
      newest.max = Math.max(newest.max, value);
    } else {
      this.buckets.push({ bucketNumber, min: value, max: value });
    }
    const oldestToKeep = bucketNumber - this.bucketCount + 1;
    while ((this.buckets[0]?.bucketNumber ?? Infinity) < oldestToKeep) {
      this.buckets.shift();
    }
  }

  get min(): number {
    return Math.min(...this.buckets.map((bucket) => bucket.min));
  }

  get max(): number {
    return Math.max(...this.buckets.map((bucket) => bucket.max));
  }

  /** Largest distance from zero, in either direction. */
  get largestMagnitude(): number {
    return Math.max(Math.abs(this.min), Math.abs(this.max));
  }
}
