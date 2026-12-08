// Tests for SpikeConfirmer: a spike seen by both sources within the window is
// one fully confident event at once; seen by one source only, a less
// confident event once the window has passed; the same source again in the window adds nothing.
import { describe, expect, it } from "vitest";
import { SpikeConfirmer } from "./spike-confirmer.js";

/** Feeds readings 100 ms apart; returns [timeMs, confidence] for each event. */
function events(readings: [board: boolean, ours: boolean][]): [number, number][] {
  const confirmer = new SpikeConfirmer(1_000, 0.5);
  return readings.flatMap(([board, ours], i) => {
    const strength = confirmer.add(i * 100, board, ours);
    return strength === undefined ? [] : [[i * 100, strength] as [number, number]];
  });
}
const nothing = (count: number): [boolean, boolean][] => Array.from({ length: count }, () => [false, false]);

describe("SpikeConfirmer", () => {
  it("gives a full-strength event at once when both sources see a spike together", () => {
    expect(events([...nothing(3), [true, true], ...nothing(20)])).toEqual([[300, 1]]);
  });

  it("gives a full-strength event when the second source agrees within the window", () => {
    expect(events([[true, false], ...nothing(5), [false, true], ...nothing(20)])).toEqual([[600, 1]]);
  });

  it("gives a weaker event once the window passes with only one source", () => {
    expect(events([[false, true], ...nothing(20)])).toEqual([[1_100, 0.5]]);
  });

  it("counts a repeat from the same source within the window as the same spike", () => {
    expect(events([[true, false], [true, false], ...nothing(20)])).toEqual([[1_100, 0.5]]);
  });

  it("starts a new spike when one arrives after an unconfirmed one has expired", () => {
    expect(events([[true, false], ...nothing(11), [false, true], ...nothing(20)])).toEqual([
      [1_100, 0.5],
      [2_300, 0.5],
    ]);
  });
});
