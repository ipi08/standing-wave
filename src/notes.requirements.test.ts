// Requirement tests for note messages: movement and spike notes from a 0-1
// value; every message the same eight whole numbers in MIDI ranges.
import { describe, expect, it } from "vitest";
import { noteFor, noteMessage, type NoteSettings } from "./notes.js";

const SETTINGS: NoteSettings = {
  everyMs: 1_000,
  durationMs: 800,
  lowestNote: 36,
  highestNote: 96,
  fixed: { pitchBend: 8192, resonance: 64, cutoff: 64, reverb: 40 },
};

describe("notes from a 0-1 value", () => {
  it("spreads 0-1 over the configured notes, as whole numbers", () => {
    expect(noteFor(0, SETTINGS)).toBe(36);
    expect(noteFor(1, SETTINGS)).toBe(96);
    expect(noteFor(0.5, SETTINGS)).toBe(66);
    expect(noteFor(2, SETTINGS)).toBe(96);
  });
});

describe("note messages", () => {
  it("are id, note, velocity, duration, pitch bend, resonance, cutoff, reverb", () => {
    expect(noteMessage(21, 60, 0.5, SETTINGS)).toEqual([21, 60, 64, 800, 8192, 64, 64, 40]);
  });

  it("keep velocity within 0-127", () => {
    expect(noteMessage(21, 60, 0, SETTINGS)[2]).toBe(0);
    expect(noteMessage(21, 60, 1.5, SETTINGS)[2]).toBe(127);
  });

  it("can carry a duration of its own", () => {
    expect(noteMessage(21, 60, 0.5, SETTINGS, 2_000)[3]).toBe(2_000);
  });
});
