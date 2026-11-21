// Requirement tests for the health composer: one key shared by the healthy
// batteries, more minor the lower their health and more major the higher,
// stranger modes when dying or drowned; tempo from slow (dying) to fast
// (drowned); patterns that evolve slowly when still and faster with movement,
// borrowing from sibling batteries; a key that moves more often with more
// movement; notes only on the pattern's beats. Seeded; no timers.
import { describe, expect, it } from "vitest";
import { Composer, modeFor, tempoFor, type BatteryNow, type CompositionSettings } from "./composition.js";

const SETTINGS: CompositionSettings = {
  steps: 8,
  lowestNote: 36,
  highestNote: 96,
  health: { dyingBelowMv: 200, denseFromMv: 800, drownedAboveMv: 1_000 },
  tempoBpm: { dying: [40, 60], healthy: [60, 100], dense: [100, 130], drowned: [130, 180] },
  changesPerBar: { still: 0.05, moving: 0.8 },
  siblingInfluence: 0.5,
  keyChangesPerMinute: { still: 0.2, moving: 6 },
  velocity: 90,
};

const battery = (id: number, mv: number, movement = 0): BatteryNow => ({ id, mv, movement });
/** Runs the composer over `minutes` with the same batteries throughout; returns every note. */
function play(batteries: BatteryNow[], minutes: number, settings = SETTINGS, seed = 1) {
  const composer = new Composer(settings, seed);
  const notes = [];
  for (let t = 0; t <= minutes * 60_000; t += 50) notes.push(...composer.advance(t, batteries));
  return { composer, notes };
}
const has = (notes: readonly number[], interval: number): boolean => notes.includes(interval);

describe("the key", () => {
  it("is more minor the lower a healthy battery's voltage, more major the higher", () => {
    const low = modeFor(250, SETTINGS);
    const high = modeFor(780, SETTINGS);
    expect(has(low, 3)).toBe(true); // minor third
    expect(has(high, 4)).toBe(true); // major third
  });

  it("grows stranger below the healthy range and above it, differently", () => {
    const dying = modeFor(100, SETTINGS);
    const drowned = modeFor(1_400, SETTINGS);
    expect(dying).not.toEqual(drowned);
    for (const mode of [dying, drowned]) expect(has(mode, 7)).toBe(false); // no perfect fifth
  });

  it("is shared: healthy batteries play only notes of the same scale", () => {
    // The key held still (it moves with movement; see below), so one scale is in play.
    const holdKey = { ...SETTINGS, keyChangesPerMinute: { still: 0, moving: 6 } };
    const { notes } = play([battery(11, 500), battery(21, 560), battery(31, 620)], 1, holdKey);
    const pitchClasses = new Set(notes.map((note) => note.note % 12));
    expect(pitchClasses.size).toBeLessThanOrEqual(7);
  });

  it("moves more often when the batteries move more", () => {
    const changes = (movement: number) => {
      const composer = new Composer(SETTINGS, 2);
      const keys = new Set<string>();
      let moves = 0;
      let last = "";
      for (let t = 0; t < 10 * 60_000; t += 50) {
        composer.advance(t, [battery(11, 500, movement), battery(21, 560, movement)]);
        const key = `${composer.key.root}`;
        if (key !== last) moves++;
        last = key;
        keys.add(key);
      }
      return moves;
    };
    expect(changes(0.9)).toBeGreaterThan(changes(0.05) * 3);
  });
});

describe("tempo", () => {
  it("is slowest when dying and fastest when drowned", () => {
    const [dying, healthy, dense, drowned] = [100, 500, 900, 1_300].map((mv) => tempoFor(mv, SETTINGS));
    expect(dying).toBeLessThan(healthy ?? 0);
    expect(healthy).toBeLessThan(dense ?? 0);
    expect(dense).toBeLessThan(drowned ?? 0);
  });

  it("plays a healthy battery's notes on its beats, at its tempo", () => {
    const { notes } = play([battery(11, 500)], 1);
    const stepMs = 60_000 / tempoFor(500, SETTINGS);
    for (const note of notes) expect(note.atMs % stepMs).toBeLessThan(50 + 1e-6);
    expect(notes.length).toBeLessThanOrEqual(60_000 / stepMs + 1);
  });
});

describe("patterns", () => {
  const changedSteps = (movement: number) => {
    const { composer } = play([battery(11, 500, movement)], 0);
    const before = [...(composer.patternOf(11) ?? [])];
    for (let t = 50; t < 2 * 60_000; t += 50) composer.advance(t, [battery(11, 500, movement)]);
    const after = composer.patternOf(11) ?? [];
    return before.filter((step, i) => step !== after[i]).length;
  };

  it("evolve slowly when a battery is still and faster when it moves", () => {
    expect(changedSteps(1)).toBeGreaterThan(changedSteps(0));
  });

  it("borrow from sibling batteries, so siblings come to share steps", () => {
    const shared = (siblingInfluence: number) => {
      const { composer } = play(
        [battery(11, 500, 0.8), battery(21, 520, 0.8)],
        5,
        { ...SETTINGS, siblingInfluence },
        3,
      );
      const [a, b] = [composer.patternOf(11) ?? [], composer.patternOf(21) ?? []];
      return a.filter((step, i) => step === b[i]).length;
    };
    expect(shared(0.9)).toBeGreaterThan(shared(0));
  });

  it("drone when dense and still: fewer, longer notes", () => {
    const still = play([battery(11, 900, 0)], 1).notes;
    const moving = play([battery(11, 900, 0.8)], 1).notes;
    expect(still.length).toBeLessThan(moving.length);
    expect(Math.min(...still.map((note) => note.durationMs))).toBeGreaterThan(Math.max(...moving.map((note) => note.durationMs)));
  });
});

describe("determinism", () => {
  it("plays the same notes for the same seed and batteries", () => {
    const batteries = [battery(11, 500, 0.3), battery(21, 560, 0.3)];
    expect(play(batteries, 1, SETTINGS, 4).notes).toEqual(play(batteries, 1, SETTINGS, 4).notes);
  });
});
