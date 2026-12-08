// CrossingCounter: counts crossings on one channel, where a crossing is the
// value jumping more than `deviations` standard deviations (default 1) above
// its recent average, reports crossings per second over a sliding window, and
// says whether the latest reading was one and how far above the average it
// was. No timers or I/O.
import { SECOND } from "../../signal/index.js";
import { RunningStats } from "./running-stats.js";

export class CrossingCounter {
  private readonly recent: RunningStats;
  private readyForNextCrossing = true;
  private readonly crossingTimesMs: number[] = [];
  /** Whether the reading passed to the latest `add` was a crossing. */
  crossedOnLastAdd = false;
  /** How many standard deviations above the recent average the latest reading was (0 if at or below it). */
  lastDeviations = 0;

  /**
   * @param thresholdMemoryMs how far back "normal" is measured when deciding what counts as a crossing
   * @param windowMs how far back crossings are counted
   * @param deviations how many standard deviations above the average a crossing must reach
   */
  constructor(
    thresholdMemoryMs: number,
    private readonly windowMs: number,
    private readonly deviations = 1,
  ) {
    this.recent = new RunningStats(thresholdMemoryMs);
  }

  /** Adds a reading; returns crossings per second over the window. */
  add(timeMs: number, elapsedMs: number, value: number): number {
    this.crossedOnLastAdd = false;
    this.lastDeviations = 0;
    if (this.recent.hasStarted) {
      const above = value - this.recent.average;
      const { standardDeviation } = this.recent;
      if (above > 0) this.lastDeviations = standardDeviation > 0 ? above / standardDeviation : Infinity;
      // Judge against the stats from before this reading, so a crossing
      // doesn't raise its own threshold.
      const threshold = this.recent.average + this.deviations * this.recent.standardDeviation;
      if (this.readyForNextCrossing && value > threshold) {
        this.crossingTimesMs.push(timeMs);
        this.crossedOnLastAdd = true;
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
