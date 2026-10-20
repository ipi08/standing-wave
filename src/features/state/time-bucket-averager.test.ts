// Tests for TimeBucketAverager: per-channel bucket averages, buckets only
// appearing once complete, gaps filled by repeating the last average, and the
// history capped at its maximum length.
import { describe, expect, it } from "vitest";
import { MINUTE, SECOND } from "../../signal/index.js";
import { TimeBucketAverager } from "./time-bucket-averager.js";

describe("TimeBucketAverager", () => {
  it("averages each channel's readings and adds the bucket once it is complete", () => {
    const averager = new TimeBucketAverager(2, MINUTE, 5);
    expect(averager.add(0, [1, 10])).toBe(false);
    expect(averager.add(30 * SECOND, [3, 20])).toBe(false);
    expect(averager.history).toEqual([[], []]);
    expect(averager.add(MINUTE, [5, 30])).toBe(true);
    expect(averager.history).toEqual([[2], [15]]);
  });

  it("repeats the last average for buckets skipped between frames", () => {
    const averager = new TimeBucketAverager(2, MINUTE, 10);
    averager.add(0, [1, 10]);
    averager.add(MINUTE, [5, 30]);
    averager.add(4 * MINUTE + 10 * SECOND, [0, 0]);
    expect(averager.history).toEqual([
      [1, 5, 5, 5],
      [10, 30, 30, 30],
    ]);
  });

  it("keeps only the most recent buckets", () => {
    const averager = new TimeBucketAverager(1, MINUTE, 3);
    for (let minute = 0; minute <= 6; minute++) averager.add(minute * MINUTE, [minute]);
    expect(averager.history).toEqual([[3, 4, 5]]);
  });
});
