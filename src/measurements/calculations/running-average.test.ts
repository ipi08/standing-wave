// Tests for RunningAverage: starting value, the known response to a step,
// independence from frame rate, and reset.
import { describe, expect, it } from "vitest";
import { RunningAverage } from "./running-average.js";

describe("RunningAverage", () => {
  it("starts at the first value", () => {
    expect(new RunningAverage(60_000).add(0, 7)).toBe(7);
  });

  it("moves 1 − 1/e of the way to a new value after one memory length", () => {
    const average = new RunningAverage(60_000);
    average.add(0, 0);
    expect(average.add(60_000, 10)).toBeCloseTo(10 * (1 - Math.exp(-1)), 12);
  });

  it("gives the same result whether time arrives in many small steps or one big one", () => {
    const manySteps = new RunningAverage(60_000);
    const oneStep = new RunningAverage(60_000);
    manySteps.add(0, 0);
    oneStep.add(0, 0);
    for (let second = 0; second < 60; second++) manySteps.add(1_000, 10);
    oneStep.add(60_000, 10);
    expect(manySteps.value).toBeCloseTo(oneStep.value, 9);
  });

  it("forgets everything on reset", () => {
    const average = new RunningAverage(60_000);
    average.add(0, 100);
    average.reset(3);
    expect(average.value).toBe(3);
    expect(average.add(1_000, 3)).toBe(3);
  });
});
