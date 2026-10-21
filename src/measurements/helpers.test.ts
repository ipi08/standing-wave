// Tests for the pure helpers: the three 0–1 scaling functions and estimateLag
// (known shifts, ties and weak similarity).
import { describe, expect, it } from "vitest";
import {
  normaliseRange,
  normaliseMagnitude,
  normaliseSigned,
  estimateLag,
} from "./helpers.js";
describe("pure helpers", () => {
  it("normaliseRange scales within the window and centres below the floor", () => {
    expect(normaliseRange(5, 0, 10, 1)).toBe(0.5);
    expect(normaliseRange(10, 0, 10, 1)).toBe(1);
    expect(normaliseRange(0.1, 0, 0.2, 1)).toBeCloseTo(0.5, 12);
    expect(normaliseRange(0.2, 0, 0.2, 1)).toBeCloseTo(0.6, 12);
  });

  it("normaliseMagnitude keeps 0 at 0 and normaliseSigned keeps 0 at 0.5", () => {
    expect(normaliseMagnitude(0, 0, 0, 1)).toBe(0);
    expect(normaliseMagnitude(3, 1, 5, 1)).toBe(0.5);
    expect(normaliseSigned(0, 4, 1)).toBe(0.5);
    expect(normaliseSigned(-4, 4, 1)).toBe(0);
    expect(normaliseSigned(0.5, 0, 1)).toBe(0.75);
  });

  it("estimateLag finds a known shift and prefers zero on ties or weak correlation", () => {
    const a = Array.from(
      { length: 200 },
      (_, i) => Math.sin(i / 7) + Math.sin(i / 3.1),
    );
    const b = a.map((_, i) => a[i - 12] ?? 0);
    expect(estimateLag(a, b, 30, 0.5)).toBe(12);
    expect(estimateLag(b, a, 30, 0.5)).toBe(-12);
    const ramp = Array.from({ length: 100 }, (_, i) => i);
    expect(estimateLag(ramp, ramp, 10, 0.5)).toBe(0);
    const alternating = Array.from({ length: 100 }, (_, i) => (i % 2 ? 1 : -1));
    expect(
      estimateLag(
        alternating,
        alternating.map((x) => -x),
        0,
        0.5,
      ),
    ).toBe(0);
  });
});
