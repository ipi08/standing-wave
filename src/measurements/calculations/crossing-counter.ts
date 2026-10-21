// CrossingCounter: counts crossings on one channel, where a crossing is the
// value jumping more than one standard deviation above its recent average, and
// reports crossings per second over a sliding window. No timers or I/O.
import { SECOND } from "../../signal/index.js";
import { RunningStats } from "./running-stats.js";

export class CrossingCounter {
  private readonly recent: RunningStats;
  private readyForNextCrossing = true;
  private readonly crossingTimesMs: number[] = [];

  /**
   * @param thresholdMemoryMs how far back "normal" is measured when deciding what counts as a crossing
   * @param windowMs how far back crossings are counted
   */
  constructor(
    thresholdMemoryMs: number,
    private readonly windowMs: number,
  ) {
    this.recent = new RunningStats(thresholdMemoryMs);
  }

  /** Adds a reading; returns crossings per second over the window. */
  add(timeMs: number, elapsedMs: number, value: number): number {
    if (this.recent.hasStarted) {
      // Judge against the stats from before this reading, so a crossing
      // doesn't raise its own threshold.
      const threshold = this.recent.average + this.recent.standardDeviation;
      if (this.readyForNextCrossing && value > threshold) {
        this.crossingTimesMs.push(timeMs);
        this.readyForNextCrossing = false;
      } else if (value <= this.recent.average) {
        // Only count again once the signal is back down to its average, so a
        // rise lasting several readings counts once.
        this.readyForNextCrossing = true;
      }
    }
    this.recent.add(elapsedMs, value);

    while ((this.crossingTimesMs[0] ?? Infinity) <= timeMs - this.windowMs) {
      this.crossingTimesMs.shift();
    }
    return this.crossingTimesMs.length / (this.windowMs / SECOND);
  }
}
