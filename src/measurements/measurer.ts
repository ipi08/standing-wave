// Measurer: runs every measurement in constants.ts MEASUREMENTS (or a list
// passed in) over each frame of readings and returns one number per
// measurement, in list order. Checks frames and fails loudly on bad ones.
// Knows nothing about what the numbers are for: no engine, OSC or I/O imports.
import { MEASUREMENTS } from "../constants.js";
import type { Frame } from "../signal/index.js";
import { startMeasurement, type RunningMeasurement } from "./start-measurement.js";
import type { Measurement } from "./types.js";

export class Measurer {
  private readonly running: RunningMeasurement[];
  private channelCount: number | undefined;
  private previousTimeMs: number | undefined;

  /** Checks every measurement now, so a bad setting stops the program at start-up. */
  constructor(readonly measurements: readonly Measurement[] = MEASUREMENTS) {
    if (measurements.length === 0) throw new Error("MEASUREMENTS is empty");
    this.running = measurements.map((measurement, index) => startMeasurement(measurement, `MEASUREMENTS[${index}]`));
  }

  /** Each measurement's latest value in its own units, behind the most recent `measure`. */
  get raw(): number[] {
    return this.running.map((measurement) => measurement.raw);
  }

  /** Adds one frame; returns each measurement's latest value (scaled where it has `scale`). */
  measure(frame: Frame): number[] {
    this.checkFrame(frame);
    for (const measurement of this.running) measurement.add(frame.t, frame.channels);
    return this.running.map((measurement) => measurement.value);
  }

  private checkFrame({ t: timeMs, channels }: Frame): void {
    this.channelCount ??= channels.length;
    if (channels.length !== this.channelCount) {
      throw new Error(`Frame has ${channels.length} channels, expected ${this.channelCount}`);
    }
    if (!channels.every(Number.isFinite) || !Number.isFinite(timeMs)) {
      throw new Error(`Frame at t=${timeMs} has non-finite values`);
    }
    if (this.previousTimeMs !== undefined && timeMs <= this.previousTimeMs) {
      throw new Error(`Frame time must increase (${timeMs} after ${this.previousTimeMs})`);
    }
    this.previousTimeMs = timeMs;
  }
}
