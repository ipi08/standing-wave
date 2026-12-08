// Tests for CrossingCounter: nothing on a flat signal, one count per rise even
// when it lasts several readings, a new count only after returning to the
// average, and crossings dropping out once they leave the window.
import { describe, expect, it } from "vitest";
import { MINUTE, SECOND } from "../../signal/index.js";
import { CrossingCounter } from "./crossing-counter.js";

const WINDOW_MS = 10 * MINUTE;

/** Feeds one reading per second; returns crossings per second after each. */
function count(values: number[]): number[] {
  const counter = new CrossingCounter(30 * MINUTE, WINDOW_MS);
  return values.map((value, second) => counter.add(second * SECOND, second === 0 ? 0 : SECOND, value));
}

const quiet = (seconds: number): number[] => new Array<number>(seconds).fill(0);
const lastOf = (rates: number[]): number | undefined => rates.at(-1);

describe("CrossingCounter", () => {
  it("counts nothing on a flat signal", () => {
    expect(lastOf(count(quiet(120)))).toBe(0);
  });

  it("reports one crossing in a 10 minute window as 1/600 per second", () => {
    expect(lastOf(count([...quiet(10), 1, ...quiet(10)]))).toBe(1 / 600);
  });

  it("counts a rise lasting several readings once", () => {
    expect(lastOf(count([...quiet(10), 1, 1, 1, 1, 1, ...quiet(10)]))).toBe(1 / 600);
  });

  it("counts a second crossing once the signal has returned to its average", () => {
    expect(lastOf(count([...quiet(10), 1, ...quiet(5), 1, ...quiet(5)]))).toBe(2 / 600);
  });

  it("drops a crossing once it is a full window old", () => {
    const rates = count([...quiet(10), 1, ...quiet(WINDOW_MS / SECOND)]);
    expect(rates[10 + WINDOW_MS / SECOND - 1]).toBe(1 / 600);
    expect(rates[10 + WINDOW_MS / SECOND]).toBe(0);
  });

  it("with a higher threshold, counts only rises that many standard deviations above the average", () => {
    // Noise of ±1 around 0 has a standard deviation of about 1.
    const noise = Array.from({ length: 120 }, (_, i) => (i % 2 === 0 ? 1 : -1));
    const counter = new CrossingCounter(MINUTE, WINDOW_MS, 3);
    const crossedAt: number[] = [];
    [...noise, 2.5, ...noise.slice(0, 10), 6, ...noise.slice(0, 10)].forEach((value, second) => {
      counter.add(second * SECOND, second === 0 ? 0 : SECOND, value);
      if (counter.crossedOnLastAdd) crossedAt.push(second);
    });
    expect(crossedAt).toEqual([131]); // the 6, not the 2.5 or the noise
  });

  it("says how many standard deviations above the recent average the latest reading was", () => {
    const counter = new CrossingCounter(MINUTE, WINDOW_MS);
    const noise = Array.from({ length: 120 }, (_, i) => (i % 2 === 0 ? 1 : -1));
    noise.forEach((value, second) => counter.add(second * SECOND, second === 0 ? 0 : SECOND, value));
    counter.add(120 * SECOND, SECOND, 4);
    expect(counter.lastDeviations).toBeCloseTo(4, 0);
    counter.add(121 * SECOND, SECOND, -3);
    expect(counter.lastDeviations).toBe(0); // below the average counts as 0
  });
});
