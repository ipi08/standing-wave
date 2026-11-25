// Requirement tests for the health composer: one key shared by the healthy
// batteries, more minor the lower their health and more major the higher,
// stranger modes when dying or drowned; tempo within the zone's range, slow
// (dying) to fast (drowned), held steady through each bar; and the shape
// handed in by each battery's controls (the battery model's outputs): how
// fast patterns change, how much they borrow from siblings, how many steps
// sound, which way they move and over how many octaves, how restless the key
// is, and each note's loudness, length and sound. Notes only on the pattern's beats. Seeded; no timers.
import { describe, expect, it } from "vitest";
import {
  Composer,
  VOICE_CONTROLS,
  modeFor,
  tempoFor,
  type BatteryNow,
  type CompositionSettings,
  type VoiceControls,
} from "./composition.js";

const SETTINGS: CompositionSettings = {
  steps: 8,
  octaves: 2,
  lowestNote: 36,
  highestNote: 96,
  health: { dyingBelowMv: 200, denseFromMv: 800, drownedAboveMv: 1_000 },
  tempoBpm: { dying: [40, 60], healthy: [60, 100], dense: [100, 130], drowned: [130, 180] },
  changesPerBar: { still: 0.05, moving: 3 },
  keyChangesPerMinute: { still: 0, moving: 6 },
  durationSteps: [0.25, 4],
};

const AT_REST = Object.fromEntries(VOICE_CONTROLS.map(({ name, neutral }) => [name, neutral])) as VoiceControls;
const battery = (id: number, mv: number, controls: Partial<VoiceControls> = {}): BatteryNow => ({
  id,
  mv,
  controls: { ...AT_REST, ...controls },
});
/** Runs the composer over `minutes` with the same batteries throughout; returns every note. */
function play(batteries: BatteryNow[], minutes: number, settings = SETTINGS, seed = 1) {
  const composer = new Composer(settings, seed);
  const notes = [];
  for (let t = 0; t <= minutes * 60_000; t += 50) notes.push(...composer.advance(t, batteries));
  return { composer, notes };
}
const has = (notes: readonly number[], interval: number): boolean => notes.includes(interval);
const averageOf = (values: readonly number[]): number => values.reduce((sum, value) => sum + value, 0) / values.length;

describe("the key", () => {
  it("is more minor the lower a healthy battery's voltage, more major the higher", () => {
    expect(has(modeFor(250, SETTINGS), 3)).toBe(true); // minor third
    expect(has(modeFor(780, SETTINGS), 4)).toBe(true); // major third
  });

  it("grows stranger below the healthy range and above it, differently", () => {
    const dying = modeFor(100, SETTINGS);
    const drowned = modeFor(1_400, SETTINGS);
    expect(dying).not.toEqual(drowned);
    for (const mode of [dying, drowned]) expect(has(mode, 7)).toBe(false); // no perfect fifth
  });

  it("is shared: healthy batteries play only notes of the same scale while the key holds", () => {
    const still = { "key moving": 0 };
    const { notes } = play([battery(11, 500, still), battery(21, 560, still), battery(31, 620, still)], 1);
    expect(new Set(notes.map((note) => note.note % 12)).size).toBeLessThanOrEqual(7);
  });

  it("moves more often the more restless the batteries want it", () => {
    const moves = (keyMoving: number) => {
      const composer = new Composer(SETTINGS, 2);
      let count = 0;
      let last = composer.key.root;
      for (let t = 0; t < 10 * 60_000; t += 50) {
        composer.advance(t, [battery(11, 500, { "key moving": keyMoving }), battery(21, 560, { "key moving": keyMoving })]);
        if (composer.key.root !== last) count++;
        last = composer.key.root;
      }
      return count;
    };
    expect(moves(0.9)).toBeGreaterThan(moves(0.1) * 3);
  });

  it("puts any note asked for into the battery's key", () => {
    const composer = new Composer(SETTINGS, 1);
    const scale = new Set(composer.key.mode.map((interval) => (interval + composer.key.root) % 12));
    for (const value of [0, 0.3, 0.77, 1]) {
      const note = composer.inKey(500, value);
      expect(scale.has(note % 12)).toBe(true);
      expect(note).toBeGreaterThanOrEqual(36);
      expect(note).toBeLessThanOrEqual(96);
    }
    expect(composer.inKey(500, 1)).toBeGreaterThan(composer.inKey(500, 0));
  });
});

describe("tempo", () => {
  it("is slowest when dying and fastest when drowned, whatever the battery asks for", () => {
    for (const tempo of [0, 0.5, 1]) {
      const [dying, healthy, dense, drowned] = [100, 500, 900, 1_300].map((mv) => tempoFor(mv, tempo, SETTINGS));
      expect(dying).toBeLessThanOrEqual(healthy ?? 0);
      expect(healthy).toBeLessThanOrEqual(dense ?? 0);
      expect(dense).toBeLessThanOrEqual(drowned ?? 0);
    }
  });

  it("moves within the zone's range as the battery asks", () => {
    expect(tempoFor(500, 0, SETTINGS)).toBe(60);
    expect(tempoFor(500, 1, SETTINGS)).toBe(100);
  });

  it("plays a battery's notes on its beats, at its tempo", () => {
    const { notes } = play([battery(11, 500, { tempo: 0.5, density: 1 })], 1);
    const stepMs = 60_000 / tempoFor(500, 0.5, SETTINGS);
    for (const note of notes) expect(note.atMs % stepMs).toBeLessThan(50 + 1e-6);
    expect(notes.length).toBeLessThanOrEqual(60_000 / stepMs + 1);
  });

  it("holds steady through a bar, changing only at the bar line", () => {
    const composer = new Composer(SETTINGS, 1);
    const times: number[] = [];
    const slowStepMs = 60_000 / tempoFor(500, 0, SETTINGS);
    for (let t = 0; t < 8 * slowStepMs; t += 10) {
      // Asks for full speed just after the bar starts: the bar keeps its slow pulse.
      const tempo = t < 100 ? 0 : 1;
      times.push(...composer.advance(t, [battery(11, 500, { tempo, density: 1, change: 0 })]).map((note) => note.atMs));
    }
    const gaps = times.slice(1).map((time, i) => time - (times[i] ?? 0));
    for (const gap of gaps) expect(gap % slowStepMs).toBeLessThan(11);
  });
});

describe("patterns", () => {
  const changedSteps = (change: number) => {
    const { composer } = play([battery(11, 500, { change })], 0);
    const before = [...(composer.patternOf(11) ?? [])];
    for (let t = 50; t < 2 * 60_000; t += 50) composer.advance(t, [battery(11, 500, { change })]);
    const after = composer.patternOf(11) ?? [];
    return before.filter((step, i) => step !== after[i]).length;
  };

  it("change slowly when the battery asks for little change and faster when it asks for more", () => {
    expect(changedSteps(1)).toBeGreaterThan(changedSteps(0));
  });

  it("borrow from sibling batteries as much as each asks, so siblings come to share steps", () => {
    const shared = (borrowing: number) => {
      const controls = { change: 0.8, borrowing };
      const { composer } = play([battery(11, 500, controls), battery(21, 520, controls)], 5, SETTINGS, 3);
      const [a, b] = [composer.patternOf(11) ?? [], composer.patternOf(21) ?? []];
      return a.filter((step, i) => step === b[i]).length;
    };
    expect(shared(0.9)).toBeGreaterThan(shared(0));
  });

  it("move the way the battery asks: falling patterns sink, rising ones climb", () => {
    const heightAfter = (direction: number) => {
      const { notes } = play([battery(11, 500, { change: 1, direction, density: 1, "key moving": 0 })], 4);
      return averageOf(notes.slice(-16).map((note) => note.note));
    };
    expect(heightAfter(0)).toBeLessThan(heightAfter(1));
  });

  it("spread over as many octaves as the composition allows, within the note range", () => {
    const span = (octaves: number) => {
      const batteries = [11, 12, 21, 22, 31, 32].map((id) => battery(id, 500, { change: 1, density: 1, "key moving": 0 }));
      const heights = play(batteries, 4, { ...SETTINGS, octaves }).notes.map((note) => note.note);
      expect(Math.min(...heights)).toBeGreaterThanOrEqual(SETTINGS.lowestNote);
      expect(Math.max(...heights)).toBeLessThanOrEqual(SETTINGS.highestNote);
      return Math.max(...heights) - Math.min(...heights);
    };
    expect(span(2)).toBeLessThan(2 * 12);
    expect(span(4)).toBeGreaterThan(3 * 12);
  });

  it("sound fewer steps when the battery asks for less density, keeping the downbeat longest", () => {
    const sparse = play([battery(11, 500, { density: 0 })], 1).notes;
    const full = play([battery(11, 500, { density: 1 })], 1).notes;
    expect(sparse.length).toBeLessThan(full.length / 3);
  });
});

describe("each note", () => {
  it("carries the battery's loudness, resonance, cutoff and reverb", () => {
    const sound = { velocity: 0.9, resonance: 0.8, cutoff: 0.2, reverb: 0.7 };
    const [note] = play([battery(11, 500, { ...sound, density: 1 })], 0.1).notes;
    expect(note).toMatchObject(sound);
  });

  it("lasts from a short fraction of a step to a drone held over several", () => {
    const stepMs = 60_000 / tempoFor(500, 0.5, SETTINGS);
    const [short] = play([battery(11, 500, { duration: 0, density: 1 })], 0.1).notes;
    const [drone] = play([battery(11, 500, { duration: 1, density: 1 })], 0.1).notes;
    expect(short?.durationMs).toBeCloseTo(0.25 * stepMs);
    expect(drone?.durationMs).toBeCloseTo(4 * stepMs);
  });
});

describe("the delta: batteries joining a leader", () => {
  const following = (follower: BatteryNow, leaderId: number, pull: number): BatteryNow => ({ ...follower, follows: { id: leaderId, pull } });

  it("changes nothing while nobody is pulled", () => {
    const batteries = [battery(11, 500, { change: 0.6 }), battery(21, 520, { change: 0.6 }), battery(31, 540, { change: 0.6 })];
    const unpulled = batteries.map((each) => following(each, 11, 0));
    expect(play(unpulled, 3, SETTINGS, 5).notes).toEqual(play(batteries, 3, SETTINGS, 5).notes);
  });

  it("brings a joined battery to play its leader's pattern, more than its other siblings'", () => {
    const shared = (pull: number) => {
      const leader = battery(11, 500, { change: 0 });
      const follower = following(battery(21, 520, { change: 0.8, borrowing: 0.3 }), 11, pull);
      const others = [battery(31, 540, { change: 0.8 }), battery(41, 560, { change: 0.8 })];
      const { composer } = play([leader, follower, ...others], 5, SETTINGS, 3);
      const [a, b] = [composer.patternOf(11) ?? [], composer.patternOf(21) ?? []];
      return a.filter((step, i) => step === b[i]).length;
    };
    expect(shared(1)).toBeGreaterThan(shared(0));
    expect(shared(1)).toBeGreaterThanOrEqual(6);
  });

  it("draws a joined battery towards its leader's tempo, as far as it is pulled", () => {
    const beats = (pull: number) => {
      const leader = battery(11, 500, { tempo: 1, density: 1 });
      const follower = following(battery(21, 520, { tempo: 0, density: 1 }), 11, pull);
      return play([leader, follower], 2).notes.filter((note) => note.id === 21).length;
    };
    expect(beats(0.5)).toBeGreaterThan(beats(0) * 1.2);
    expect(beats(1)).toBeGreaterThan(beats(0.5) * 1.1);
  });
});

describe("determinism", () => {
  it("plays the same notes for the same seed and batteries", () => {
    const batteries = [battery(11, 500, { change: 0.3 }), battery(21, 560, { change: 0.3 })];
    expect(play(batteries, 1, SETTINGS, 4).notes).toEqual(play(batteries, 1, SETTINGS, 4).notes);
  });
});
