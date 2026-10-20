// SpikeCounter: counts spikes on one channel, where a spike is the value
// jumping more than one standard deviation above its recent average, and
// reports spikes per minute over a sliding window. No timers or I/O.
import { MINUTE } from "../../signal/index.js";
import { RunningStats } from "./running-stats.js";

export class SpikeCounter {
  private readonly recent: RunningStats;
  private readyForNextSpike = true;
  private readonly spikeTimesMs: number[] = [];

  /**
   * @param thresholdMemoryMs how far back "normal" is measured when deciding what counts as a spike
   * @param windowMs how far back spikes are counted
   */
  constructor(
    thresholdMemoryMs: number,
    private readonly windowMs: number,
  ) {
    this.recent = new RunningStats(thresholdMemoryMs);
  }

  /** Adds a reading; returns spikes per minute over the window. */
  add(timeMs: number, elapsedMs: number, value: number): number {
    if (this.recent.hasStarted) {
      // Judge against the stats from before this reading, so a spike doesn't
      // raise its own threshold.
      const threshold = this.recent.average + this.recent.standardDeviation;
      if (this.readyForNextSpike && value > threshold) {
        this.spikeTimesMs.push(timeMs);
        this.readyForNextSpike = false;
      } else if (value <= this.recent.average) {
        // Only count again once the signal is back down to its average, so a
        // spike lasting several readings counts once.
        this.readyForNextSpike = true;
      }
    }
    this.recent.add(elapsedMs, value);

    while ((this.spikeTimesMs[0] ?? Infinity) <= timeMs - this.windowMs) {
      this.spikeTimesMs.shift();
    }
    return this.spikeTimesMs.length / (this.windowMs / MINUTE);
  }
}
