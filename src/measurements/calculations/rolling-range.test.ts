// Tests for RollingRange: min, max and largest magnitude within the window,
// and old values dropping out once the window has moved past them.
import { describe, expect, it } from "vitest";
import { MINUTE } from "../../signal/index.js";
import { RollingRange } from "./rolling-range.js";

describe("RollingRange", () => {
  it("tracks the smallest, largest and largest-magnitude values", () => {
    const range = new RollingRange(48 * MINUTE);
    [3, -5, 2].forEach((value, minute) => range.add(minute * MINUTE, value));
    expect(range.min).toBe(-5);
    expect(range.max).toBe(3);
    expect(range.largestMagnitude).toBe(5);
  });

  it("forgets a value once the window has moved past it", () => {
    // 48 minute window in 48 buckets of one minute each.
    const range = new RollingRange(48 * MINUTE);
    range.add(0, 100);
    for (let minute = 1; minute <= 47; minute++) range.add(minute * MINUTE, 0);
    expect(range.max).toBe(100);
    range.add(48 * MINUTE, 0);
    expect(range.max).toBe(0);
  });
});
