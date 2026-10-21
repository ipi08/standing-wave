// Tests for EventTracker on its own: no event on a flat signal, a full event
// ending back at phase 0 with the baseline untouched, and false alarms (a rise
// that never peaks, a fall that never recovers) giving up and staying quiet.
import { describe, expect, it } from "vitest";
import { HOUR, MINUTE } from "../../signal/index.js";
import { MOSS_LARGE_EVENTS } from "../../test-fixtures/moss-measurements.js";
import { EventTracker } from "./event-tracker.js";

type Reading = { timeMs: number; levelMv: number; phase: number };

function track(untilMs: number, signalAt: (timeMs: number) => number): Reading[] {
  const tracker = new EventTracker(MOSS_LARGE_EVENTS);
  const readings: Reading[] = [];
  for (let timeMs = 0; timeMs < untilMs; timeMs += MINUTE) {
    const elapsedMs = timeMs === 0 ? 0 : MINUTE;
    readings.push({ timeMs, ...tracker.add(timeMs, elapsedMs, signalAt(timeMs)) });
  }
  return readings;
}

const between = (readings: Reading[], fromMs: number, toMs: number): Reading[] =>
  readings.filter((reading) => reading.timeMs >= fromMs && reading.timeMs < toMs);

describe("EventTracker", () => {
  it("reports no event and zero level on a flat signal", () => {
    const readings = track(12 * HOUR, () => 4);
    expect(readings.every((reading) => reading.phase === 0 && reading.levelMv === 0)).toBe(true);
  });

  const smoothStep = (fraction: number): number => (1 - Math.cos(Math.PI * fraction)) / 2;
  /** The nominal large depolarisation, starting 1 h in. */
  const event = (timeMs: number): number => {
    const sinceStart = timeMs - HOUR;
    if (sinceStart < 0 || sinceStart >= 10.3 * HOUR) return 0;
    if (sinceStart < 6.2 * HOUR) return 30 * smoothStep(sinceStart / (6.2 * HOUR));
    if (sinceStart < 7.5 * HOUR) return 30 - 61 * smoothStep((sinceStart - 6.2 * HOUR) / (1.3 * HOUR));
    return -31 * (1 - smoothStep((sinceStart - 7.5 * HOUR) / (2.8 * HOUR)));
  };

  it("ends a full event at phase 0 with the baseline where it was before", () => {
    const readings = track(14 * HOUR, event);
    expect(Math.max(...readings.map((reading) => reading.phase))).toBeGreaterThan(0.99);
    const after = between(readings, 11.3 * HOUR, 14 * HOUR);
    expect(after.every((reading) => reading.phase === 0)).toBe(true);
    expect(after.every((reading) => Math.abs(reading.levelMv) < 0.5)).toBe(true);
  });

  it("gives up on a rise that never peaks and treats it as a shift in baseline", () => {
    // A step to +15 mV that stays there, e.g. an electrode shifting.
    const readings = track(24 * HOUR, (timeMs) => (timeMs < HOUR ? 0 : 15));
    expect(between(readings, 2 * HOUR, 3 * HOUR).every((reading) => reading.phase > 0)).toBe(true);
    // Rising should give up 3 × the expected detection-to-peak time (≈ 11.3 h) after detection.
    const afterGivingUp = between(readings, 13 * HOUR, 24 * HOUR);
    expect(afterGivingUp.every((reading) => reading.phase === 0)).toBe(true);
    expect(afterGivingUp.every((reading) => Math.abs(reading.levelMv) < 0.5)).toBe(true);
  });

  it("follows an event smeared across 4 channels it reaches 50 min apart, with no false event after", () => {
    // The channel average of the same event arriving at each electrode in turn,
    // as the simulator's slowest layers do: lower peak, shallower and longer trough.
    const averageOfFour = (timeMs: number): number =>
      [0, 1, 2, 3].reduce((sum, channel) => sum + event(timeMs - channel * 50 * MINUTE), 0) / 4;
    const readings = track(36 * HOUR, averageOfFour);
    expect(Math.max(...readings.map((reading) => reading.phase))).toBeGreaterThan(0.99);
    const after = between(readings, 15 * HOUR, 36 * HOUR);
    expect(after.every((reading) => reading.phase === 0)).toBe(true);
    expect(after.every((reading) => Math.abs(reading.levelMv) < 1)).toBe(true);
  });

  it("gives up on a fall that never recovers without treating the low point as baseline", () => {
    const readings = track(24 * HOUR, (timeMs) => {
      if (timeMs < HOUR) return 0;
      if (timeMs < 7 * HOUR) return (30 * (timeMs - HOUR)) / (6 * HOUR);
      return -31;
    });
    expect(between(readings, 7 * HOUR, 8 * HOUR).every((reading) => reading.phase > 0)).toBe(true);
    // Falling gives up after a whole nominal event (10.3 h) from the peak at 7 h.
    const afterGivingUp = between(readings, 17.5 * HOUR, 24 * HOUR);
    expect(afterGivingUp.every((reading) => reading.phase === 0)).toBe(true);
    // The baseline was not reset to -31 mV, so the level stays clearly negative.
    expect(afterGivingUp.every((reading) => reading.levelMv < -20)).toBe(true);
  });
});
