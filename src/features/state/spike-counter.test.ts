// Tests for SpikeCounter: nothing on a flat signal, one count per spike even
// when it lasts several readings, a new count only after returning to the
// average, and spikes dropping out once they leave the window.
import { describe, expect, it } from "vitest";
import { MINUTE, SECOND } from "../../signal/index.js";
import { SpikeCounter } from "./spike-counter.js";

const WINDOW_MS = 10 * MINUTE;

/** Feeds one reading per second; returns spikes per minute after each. */
function count(values: number[]): number[] {
  const counter = new SpikeCounter(30 * MINUTE, WINDOW_MS);
  return values.map((value, second) => counter.add(second * SECOND, second === 0 ? 0 : SECOND, value));
}

const quiet = (seconds: number): number[] => new Array<number>(seconds).fill(0);
const lastOf = (rates: number[]): number | undefined => rates.at(-1);

describe("SpikeCounter", () => {
  it("counts nothing on a flat signal", () => {
    expect(lastOf(count(quiet(120)))).toBe(0);
  });

  it("reports one spike in a 10 minute window as 0.1 per minute", () => {
    expect(lastOf(count([...quiet(10), 1, ...quiet(10)]))).toBe(0.1);
  });

  it("counts a spike lasting several readings once", () => {
    expect(lastOf(count([...quiet(10), 1, 1, 1, 1, 1, ...quiet(10)]))).toBe(0.1);
  });

  it("counts a second spike once the signal has returned to its average", () => {
    expect(lastOf(count([...quiet(10), 1, ...quiet(5), 1, ...quiet(5)]))).toBe(0.2);
  });

  it("drops a spike once it is a full window old", () => {
    const rates = count([...quiet(10), 1, ...quiet(WINDOW_MS / SECOND)]);
    expect(rates[10 + WINDOW_MS / SECOND - 1]).toBe(0.1);
    expect(rates[10 + WINDOW_MS / SECOND]).toBe(0);
  });
});
