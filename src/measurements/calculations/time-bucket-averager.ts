// TimeBucketAverager: averages each channel's readings into fixed-length time
// buckets (e.g. one value per simulated minute) and keeps the most recent
// ones, giving an evenly spaced history for comparing channels. No timers or
// I/O.

export class TimeBucketAverager {
  /** history[channel][bucket], oldest first. */
  readonly history: number[][];
  private currentBucket: number | undefined;
  private sumsInCurrentBucket: number[];
  private readingsInCurrentBucket = 0;

  constructor(
    channelCount: number,
    private readonly bucketMs: number,
    private readonly maxBuckets: number,
  ) {
    this.history = Array.from({ length: channelCount }, () => []);
    this.sumsInCurrentBucket = new Array<number>(channelCount).fill(0);
  }

  /** Adds one frame's readings; returns true when at least one bucket was completed. */
  add(timeMs: number, readings: readonly number[]): boolean {
    const bucket = Math.floor(timeMs / this.bucketMs);
    let completedBucket = false;

    if (this.currentBucket !== undefined && bucket !== this.currentBucket) {
      // If frames are further apart than one bucket, repeat the finished
      // bucket's average for the skipped buckets so the history stays evenly
      // spaced in time.
      const bucketsToFill = Math.min(bucket - this.currentBucket, this.maxBuckets);
      for (const [channel, channelHistory] of this.history.entries()) {
        const average = (this.sumsInCurrentBucket[channel] ?? 0) / this.readingsInCurrentBucket;
        for (let n = 0; n < bucketsToFill; n++) channelHistory.push(average);
        if (channelHistory.length > this.maxBuckets) {
          channelHistory.splice(0, channelHistory.length - this.maxBuckets);
        }
      }
      this.sumsInCurrentBucket.fill(0);
      this.readingsInCurrentBucket = 0;
      completedBucket = true;
    }

    this.currentBucket = bucket;
    for (const [channel, reading] of readings.entries()) {
      this.sumsInCurrentBucket[channel] = (this.sumsInCurrentBucket[channel] ?? 0) + reading;
    }
    this.readingsInCurrentBucket++;
    return completedBucket;
  }
}
