// RunningStats: the running average and standard deviation (how far values
// typically stray from the average) of a stream, gradually forgetting older
// values. Kept as two numbers, so memory doesn't grow. Arithmetic only; no
// timers or I/O.
import { smoothingWeight } from "../helpers.js";

export class RunningStats {
  average = 0;
  hasStarted = false;
  /** Standard deviation squared; stored this way because it updates cleanly. */
  private variance = 0;

  /** @param memoryMs roughly how far back the statistics reach; older values fade out smoothly. */
  constructor(private readonly memoryMs: number) {}

  get standardDeviation(): number {
    return Math.sqrt(this.variance);
  }

  /** Adds a value that arrived `elapsedMs` after the previous one. */
  add(elapsedMs: number, value: number): void {
    if (!this.hasStarted) {
      this.hasStarted = true;
      this.average = value;
      return;
    }
    // Updating average and spread together from the same step keeps both
    // exact without storing any past values.
    const weight = smoothingWeight(elapsedMs, this.memoryMs);
    const distanceFromAverage = value - this.average;
    const averageShift = weight * distanceFromAverage;
    this.average += averageShift;
    this.variance = (1 - weight) * (this.variance + distanceFromAverage * averageShift);
  }
}
