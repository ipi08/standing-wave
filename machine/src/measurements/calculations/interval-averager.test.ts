// Tests for IntervalAverager: the first reading handed on at once, readings
// averaged per interval, interval 0 handing on every reading, and readings
// further apart than the interval each handed on alone (as before fast reading).
import { describe, expect, it } from "vitest";
import { IntervalAverager } from "./interval-averager.js";

describe("IntervalAverager", () => {
  it("hands on the first reading straight away", () => {
    expect(new IntervalAverager(1_000).add(0, [4, 8])).toEqual({
      timeMs: 0,
      elapsedMs: 0,
      channels: [4, 8],
    });
  });

  it("averages the readings in each interval and hands them on when it is complete", () => {
    const averager = new IntervalAverager(1_000);
    averager.add(0, [0]);
    const handedOn = [250, 500, 750, 1_000].map((timeMs) => averager.add(timeMs, [timeMs / 250]));
    expect(handedOn.slice(0, 3)).toEqual([undefined, undefined, undefined]);
    expect(handedOn[3]).toEqual({ timeMs: 1_000, elapsedMs: 1_000, channels: [2.5] });
  });

  it("hands on every reading when the interval is 0", () => {
    const averager = new IntervalAverager(0);
    expect([0, 50, 100].map((timeMs) => averager.add(timeMs, [timeMs])?.channels)).toEqual([[0], [50], [100]]);
  });

  it("hands on each reading alone when readings are further apart than the interval", () => {
    const averager = new IntervalAverager(1_000);
    const handedOn = [0, 60_000, 120_000].map((timeMs) => averager.add(timeMs, [timeMs]));
    expect(handedOn.map((reading) => reading?.channels)).toEqual([[0], [60_000], [120_000]]);
    expect(handedOn.map((reading) => reading?.elapsedMs)).toEqual([0, 60_000, 60_000]);
  });
});
