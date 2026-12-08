// RunningAverage: the average of a stream of values that gradually forgets
// older values. Kept as one number, so memory doesn't grow however long the
// input runs. Arithmetic only; no timers or I/O.
import { smoothingWeight } from "../helpers.js";

export class RunningAverage {
  value = 0;
  private hasStarted = false;

  /** @param memoryMs roughly how far back the average reaches; older values fade out smoothly. */
  constructor(private readonly memoryMs: number) {}

  /** Adds a value that arrived `elapsedMs` after the previous one; returns the new average. */
  add(elapsedMs: number, value: number): number {
    if (!this.hasStarted) {
      this.hasStarted = true;
      this.value = value;
    } else {
      this.value += smoothingWeight(elapsedMs, this.memoryMs) * (value - this.value);
    }
    return this.value;
  }

  /** Forgets everything and starts again from `value`. */
  reset(value: number): void {
    this.hasStarted = true;
    this.value = value;
  }
}
