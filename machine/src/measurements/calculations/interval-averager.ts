// IntervalAverager: lets a measurement listen to the input at its own rate. It
// collects readings and hands on their average at most once per interval of
// signal time, so a slow measurement hears smoothed input and a fast one
// (interval 0) hears every reading. No timers or I/O.
import type { Reading } from "../types.js";

export class IntervalAverager {
  private sums: number[] = [];
  private count = 0;
  private lastHandedOnMs: number | undefined;

  /** @param everyMs signal time between hand-ons; 0 hands on every reading */
  constructor(private readonly everyMs: number) {}

  /**
   * Adds one reading. Returns the average of the readings collected since the
   * last hand-on, once at least `everyMs` has passed; otherwise undefined. The
   * very first reading is handed on straight away.
   */
  add(timeMs: number, channels: readonly number[]): Reading | undefined {
    for (const [channel, value] of channels.entries()) this.sums[channel] = (this.sums[channel] ?? 0) + value;
    this.count++;

    const elapsedMs = this.lastHandedOnMs === undefined ? 0 : timeMs - this.lastHandedOnMs;
    if (this.lastHandedOnMs !== undefined && elapsedMs < this.everyMs) return undefined;

    const averaged = this.sums.map((sum) => sum / this.count);
    this.sums = [];
    this.count = 0;
    this.lastHandedOnMs = timeMs;
    return {
      timeMs,
      elapsedMs,
      channels: averaged,
    };
  }
}
