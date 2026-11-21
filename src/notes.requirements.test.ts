// Requirement tests for turning battery values into MIDI-style notes: health
// from the voltage, a register per health zone; movement and spike notes from
// a 0-1 value; every message the same eight whole numbers in MIDI ranges.
import { describe, expect, it } from "vitest";
import { healthNote, noteFor, noteMessage, type NoteSettings } from "./notes.js";

const SETTINGS: NoteSettings = {
  everyMs: 1_000,
  durationMs: 800,
  lowestNote: 36,
  highestNote: 96,
  health: { dyingBelowMv: 200, denseFromMv: 800, drownedAboveMv: 1_000 },
  fixed: { pitchBend: 8192, resonance: 64, cutoff: 64, reverb: 40 },
};

describe("health notes", () => {
  const note = (mv: number): number => healthNote(mv, SETTINGS);

  it("gives each zone its own register, lowest for dying, highest for drowned", () => {
    const [dying, healthy, dense, drowned] = [note(100), note(550), note(900), note(1_200)];
    expect(dying).toBeLessThan(note(200));
    expect(healthy).toBeGreaterThan(note(199));
    expect(dense).toBeGreaterThan(note(799));
    expect(drowned).toBeGreaterThan(note(1_000));
    expect([dying, healthy, dense, drowned]).toEqual([...[dying, healthy, dense, drowned]].sort((a, b) => a - b));
  });

  it("never falls as the voltage rises, and stays within the configured notes", () => {
    const notes = Array.from({ length: 2_100 }, (_, mv) => note(mv));
    expect(notes.every((value, i) => i === 0 || value >= (notes[i - 1] ?? 0))).toBe(true);
    expect(Math.min(...notes)).toBe(36);
    expect(Math.max(...notes)).toBe(96);
  });
});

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
});
