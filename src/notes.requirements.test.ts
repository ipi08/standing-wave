// Requirement tests for note messages: every message the same eight whole
// numbers, 0-127 except the id and the duration in ms; movement and spike
// notes last as long as the battery's duration control says.
import { describe, expect, it } from "vitest";
import { durationFor, noteMessage, toMidi } from "./notes.js";

const SOUND = { velocity: 0.5, bend: 0.5, resonance: 0.8, cutoff: 0.2, reverb: 0.3 };

describe("values for RNBO", () => {
  it("turn 0-1 into whole numbers 0-127", () => {
    expect([0, 0.5, 1, -0.2, 1.4].map(toMidi)).toEqual([0, 64, 127, 0, 127]);
  });
});

describe("note messages", () => {
  it("are id, note, velocity, duration, pitch bend, resonance, cutoff, reverb", () => {
    expect(noteMessage(21, 60, 800, SOUND)).toEqual([21, 60, 64, 800, 64, 102, 25, 38]);
  });

  it("keep velocity within 0-127", () => {
    expect(noteMessage(21, 60, 800, { ...SOUND, velocity: 0 })[2]).toBe(0);
    expect(noteMessage(21, 60, 800, { ...SOUND, velocity: 1.5 })[2]).toBe(127);
  });
});

describe("movement and spike note lengths", () => {
  it("run from the shortest to the longest as the duration control goes 0 to 1", () => {
    const settings = { durationMs: [200, 3_000] as [number, number] };
    expect(durationFor(0, settings)).toBe(200);
    expect(durationFor(1, settings)).toBe(3_000);
    expect(durationFor(0.5, settings)).toBe(1_600);
  });
});
