// Requirement tests for what each battery has just played, as inputs to the
// battery model so it can phrase: its health as one number across the zones,
// how long since its last note and its last accent, how high and loud its
// last note was, and how many notes it played lately.
import { describe, expect, it } from "vitest";
import { PLAYED_INPUTS, PlayedNotes, type PlayedNotesSettings } from "./played-notes.js";

const SETTINGS: PlayedNotesSettings = {
  health: { dyingBelowMv: 200, denseFromMv: 800, drownedAboveMv: 1_000 },
  lowestNote: 36,
  highestNote: 96,
  sinceLastNoteFullMs: 8_000,
  notesLatelyMs: 30_000,
  notesLatelyFull: 10,
};
const named = (values: number[]): Record<string, number> =>
  Object.fromEntries(PLAYED_INPUTS.map(({ name }, i) => [name, values[i] ?? NaN]));

describe("what a battery has just played", () => {
  it("before it has played: health from its voltage, long since any note, nothing lately", () => {
    expect(named(new PlayedNotes(SETTINGS).inputs(11, 0, 500))).toEqual({
      health: 0.375, // halfway through the healthy zone, the second of four
      "since last note": 1,
      "since last accent": 1,
      "last note height": 0.5,
      "last note loudness": 0,
      "notes lately": 0,
    });
  });

  it("puts health across the zones in order: dying, healthy, dense, drowned", () => {
    const played = new PlayedNotes(SETTINGS);
    const health = [100, 500, 900, 1_500].map((mv) => named(played.inputs(11, 0, mv)).health ?? 0);
    expect(health).toEqual([...health].sort((a, b) => a - b));
    expect(health[0]).toBeLessThan(0.25);
    expect(health[3]).toBeGreaterThan(0.75);
  });

  it("remembers its last note, counts its notes lately, and keeps each battery apart", () => {
    const played = new PlayedNotes(SETTINGS);
    for (let i = 0; i < 5; i++) played.played(11, i * 1_000, 36, 0.2, false);
    played.played(11, 6_000, 96, 0.8, false);
    const now = named(played.inputs(11, 10_000, 500));
    expect(now["since last note"]).toBeCloseTo(0.5); // 4 s of 8
    expect(now["since last accent"]).toBe(1);
    expect(now["last note height"]).toBe(1);
    expect(now["last note loudness"]).toBe(0.8);
    expect(now["notes lately"]).toBeCloseTo(0.6); // 6 of 10
    expect(named(played.inputs(21, 10_000, 500))["notes lately"]).toBe(0);
  });

  it("counts an accent (a movement or spike note) apart from its pattern's notes", () => {
    const played = new PlayedNotes(SETTINGS);
    played.played(11, 0, 60, 0.5, true);
    played.played(11, 6_000, 60, 0.5, false);
    const now = named(played.inputs(11, 8_000, 500));
    expect(now["since last accent"]).toBe(1);
    expect(now["since last note"]).toBeCloseTo(0.25);
  });

  it("forgets notes older than its memory", () => {
    const played = new PlayedNotes(SETTINGS);
    played.played(11, 0, 60, 0.5, false);
    expect(named(played.inputs(11, 31_000, 500))["notes lately"]).toBe(0);
  });
});
