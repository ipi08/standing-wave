// Tests for the pure helpers: the two 0–1 scaling functions.
import { describe, expect, it } from "vitest";
import { normaliseMagnitude, normaliseSigned } from "./helpers.js";
describe("pure helpers", () => {
  it("normaliseMagnitude keeps 0 at 0 and normaliseSigned keeps 0 at 0.5", () => {
    expect(normaliseMagnitude(0, 0, 0, 1)).toBe(0);
    expect(normaliseMagnitude(3, 1, 5, 1)).toBe(0.5);
    expect(normaliseSigned(0, 4, 1)).toBe(0.5);
    expect(normaliseSigned(-4, 4, 1)).toBe(0);
    expect(normaliseSigned(0.5, 0, 1)).toBe(0.75);
  });
});
