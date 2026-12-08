// Tests for RunningStats against inputs with known answers: a constant, a
// steady ramp (spread = slope × memory) and a value alternating ±1.
import { describe, expect, it } from "vitest";
import { RunningStats } from "./running-stats.js";

function feed(stats: RunningStats, steps: number, valueAt: (step: number) => number): void {
  for (let step = 0; step < steps; step++) stats.add(step === 0 ? 0 : 1_000, valueAt(step));
}

describe("RunningStats", () => {
  it("has the constant as its average and no spread for a constant input", () => {
    const stats = new RunningStats(60_000);
    feed(stats, 500, () => 5);
    expect(stats.average).toBe(5);
    expect(stats.standardDeviation).toBe(0);
  });

  it("settles to a spread of slope × memory on a steady ramp", () => {
    const stats = new RunningStats(60_000);
    feed(stats, 3_000, (step) => step);
    // 1 unit per second × 60 s memory.
    expect(stats.standardDeviation / 60).toBeCloseTo(1, 2);
  });

  it("has an average near 0 and spread near 1 for a value alternating ±1", () => {
    const stats = new RunningStats(60_000);
    feed(stats, 3_000, (step) => (step % 2 === 0 ? 1 : -1));
    expect(Math.abs(stats.average)).toBeLessThan(0.05);
    expect(stats.standardDeviation).toBeCloseTo(1, 1);
  });
});
