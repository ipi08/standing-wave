// Requirement tests for listening rates: the same calculation at two rates
// counts different things. Crossings on every reading count a 2-per-second
// pulse train; crossings once a second hear those pulses averaged away. Also
// all the moss measurements on simulator output at 50 ms readings.
import { describe, expect, it } from "vitest";
import { MossSimulator, SECOND } from "../signal/index.js";
import { FAST_CROSSINGS, MOSS, MOSS_SLOW_MEASUREMENTS } from "../test-fixtures/moss-measurements.js";

/** Readings 20 times a second: fast enough to see sub-second spikes. */
const READING_INTERVAL_MS = 50;
const ALL_MOSS = [...MOSS_SLOW_MEASUREMENTS, FAST_CROSSINGS];
import { Measurer } from "./measurer.js";
import type { Measurement } from "./types.js";

/** Feeds readings every `intervalMs` until `untilMs`; returns the raw values after the last one. */
function lastRaw(
  measurements: readonly Measurement[],
  intervalMs: number,
  untilMs: number,
  channelsAt: (timeMs: number) => number[],
): number[] {
  const measurer = new Measurer(measurements);
  for (let timeMs = 0; timeMs < untilMs; timeMs += intervalMs) measurer.measure({ t: timeMs, channels: channelsAt(timeMs) });
  return measurer.raw;
}

/** 1 mV pulses lasting 150 ms, twice a second, on all four channels; 0 mV otherwise. */
const twoPulsesPerSecond = (timeMs: number): number[] => {
  const pulse = timeMs % 500 < 150 ? 1 : 0;
  return [pulse, pulse, pulse, pulse];
};

const slowCrossings = MOSS_SLOW_MEASUREMENTS[MOSS.crossings] as Measurement;

describe("crossings on every reading", () => {
  // Run for 60 s: the threshold settles over its 10 s memory.
  it("counts a 2-per-second pulse train as 2 per second", () => {
    expect(lastRaw([FAST_CROSSINGS], 50, 60 * SECOND, twoPulsesPerSecond)).toEqual([2]);
  });

  it("reads 0 on a flat input", () => {
    expect(lastRaw([FAST_CROSSINGS], 50, 20 * SECOND, () => [3, 3, 3, 3])).toEqual([0]);
  });
});

describe("each rate counts its own crossings", () => {
  it("once a second, the sub-second pulses are averaged away and none are counted", () => {
    expect(lastRaw([slowCrossings, FAST_CROSSINGS], 50, 60 * SECOND, twoPulsesPerSecond)).toEqual([0, 2]);
  });
});

describe("all the moss measurements on simulator output at 50 ms readings", () => {
  it("keeps every scaled measurement between 0 and 1", () => {
    const simulator = new MossSimulator({ seed: 4, readingIntervalMs: READING_INTERVAL_MS });
    const measurer = new Measurer(ALL_MOSS);
    let allInRange = true;
    for (let timeMs = 0; timeMs < 2 * 60 * SECOND; timeMs += READING_INTERVAL_MS) {
      const values = measurer.measure({ t: timeMs, channels: simulator.sampleAt(timeMs) });
      allInRange &&= measurer.measurements.every(
        (measurement, index) => measurement.scale === undefined || ((values[index] ?? NaN) >= 0 && (values[index] ?? NaN) <= 1),
      );
    }
    expect(allInRange).toBe(true);
  });

  it("finds the simulator's fast spikes", () => {
    const simulator = new MossSimulator({ seed: 4, readingIntervalMs: READING_INTERVAL_MS });
    const [perSecond] = lastRaw([FAST_CROSSINGS], READING_INTERVAL_MS, 2 * 60 * SECOND, (timeMs) => simulator.sampleAt(timeMs));
    // The simulator's fast spikes average 1.2 per second; overlapping ones merge, so fewer are distinct.
    expect(perSecond).toBeGreaterThan(0.4);
    expect(perSecond).toBeLessThan(1.5);
  });
});
