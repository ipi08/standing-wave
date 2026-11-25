// The health composer: each battery plays a short pattern in one key shared
// by the healthy batteries. The rules keep it coherent: health picks the
// mode (more minor the lower, more major the higher, stranger modes when
// dying or drowned) and the tempo range (slow when dying, fast when
// drowned); patterns range over `octaves` of the mode, centred in the note
// range; notes fall on the step grid; tempo and the pattern's shape change
// only at bar lines. Each battery's controls (VOICE_CONTROLS, from the battery
// model) shape it: tempo within the range, how fast patterns change and
// borrow from siblings, how many steps sound, which way they move, how
// restless the key is, and each note's loudness, length and sound. A battery
// pulled into a leader's delta (`follows`) borrows from the leader and drifts
// to its tempo, as far as it is pulled; unpulled, nothing changes.
// Pure and seeded: time is handed in; no config, OSC, engine or I/O.
import type { NamedInput } from "./measurements/index.js";
import type { Sound } from "./notes.js";
import { hash, rng } from "./signal/random.js";

export type CompositionSettings = {
  /** Steps in each battery's pattern (one bar). */
  steps: number;
  /** How many octaves of the mode a pattern's steps range over, centred in the note range. */
  octaves: number;
  lowestNote: number;
  highestNote: number;
  /** Health zones by voltage: dying below dyingBelowMv, dense from denseFromMv, drowned above drownedAboveMv. */
  health: { dyingBelowMv: number; denseFromMv: number; drownedAboveMv: number };
  /** Beats per minute each zone allows, slowest to fastest; the battery's tempo control picks within it. */
  tempoBpm: { dying: [number, number]; healthy: [number, number]; dense: [number, number]; drowned: [number, number] };
  /** Steps of a pattern changed per bar, at the change control's 0 and 1. */
  changesPerBar: { still: number; moving: number };
  /** How often the shared key moves, at the batteries' average key moving 0 and 1. */
  keyChangesPerMinute: { still: number; moving: number };
  /** How long a note lasts, in steps, at the duration control's 0 and 1. */
  durationSteps: [number, number];
};

/**
 * What a battery's controls are called (the battery model's outputs, by name
 * in training plans) and where each rests, all 0-1. tempo: within the zone's
 * range; change: steps changed per bar; borrowing: how often a change takes a
 * sibling's step; density: share of steps that sound (the downbeat last to
 * go); direction: 0 falling, 1 rising; key moving: how often the shared key
 * moves, by a semitone above 0.5, a fifth below; then each note's velocity,
 * duration, resonance, cutoff and reverb.
 */
export const VOICE_CONTROLS = [
  { name: "tempo", neutral: 0.5 },
  { name: "change", neutral: 0.15 },
  { name: "borrowing", neutral: 0.5 },
  { name: "density", neutral: 0.7 },
  { name: "direction", neutral: 0.5 },
  { name: "key moving", neutral: 0.1 },
  { name: "velocity", neutral: 0.6 },
  { name: "duration", neutral: 0.2 },
  { name: "resonance", neutral: 0.4 },
  { name: "cutoff", neutral: 0.5 },
  { name: "reverb", neutral: 0.3 },
] as const satisfies readonly NamedInput[];
export type VoiceControls = Record<(typeof VOICE_CONTROLS)[number]["name"], number>;

/** A battery as the composer hears it now: its id, its voltage, its controls, and the leader pulling it (pull 0-1, 1 joined), if any. */
export type BatteryNow = { id: number; mv: number; controls: VoiceControls; follows?: { id: number; pull: number } };
export type NoteEvent = { id: number; atMs: number; note: number; durationMs: number } & Sound;

/** Modes as semitones above the root, darkest to brightest across the healthy range. */
const HEALTHY_MODES = [
  [0, 1, 3, 5, 7, 8, 10], // Phrygian
  [0, 2, 3, 5, 7, 8, 10], // Aeolian (natural minor)
  [0, 2, 3, 5, 7, 9, 10], // Dorian
  [0, 2, 4, 5, 7, 9, 10], // Mixolydian
  [0, 2, 4, 5, 7, 9, 11], // Ionian (major)
];
const DENSE_MODE = [0, 2, 4, 6, 7, 9, 11]; // Lydian: brightest, its raised fourth tense
const DYING_MODE = [0, 1, 3, 5, 6, 8, 10]; // Locrian: no perfect fifth
const NEARLY_DEAD_MODE = [0, 2, 3, 5, 6, 8, 9, 11]; // diminished: stranger still
const DROWNED_MODE = [0, 2, 4, 6, 8, 10]; // whole tone: rootless, unlike the dying modes

const ZONES = ["dying", "healthy", "dense", "drowned"] as const;
type Zone = (typeof ZONES)[number];

/** A voltage's health zone as a number (0 dying, 1 healthy, 2 dense, 3 drowned) and its position within the zone, 0-1. */
export function healthOf(mv: number, settings: Pick<CompositionSettings, "health">): { zone: number; position: number } {
  const { zone, position } = zoneOf(mv, settings);
  return { zone: ZONES.indexOf(zone), position };
}

function zoneOf(mv: number, settings: Pick<CompositionSettings, "health">): { zone: Zone; position: number } {
  const { dyingBelowMv, denseFromMv, drownedAboveMv } = settings.health;
  const within = (from: number, to: number) => Math.min(1, Math.max(0, (mv - from) / (to - from)));
  if (mv < dyingBelowMv) return { zone: "dying", position: within(0, dyingBelowMv) };
  if (mv < denseFromMv) return { zone: "healthy", position: within(dyingBelowMv, denseFromMv) };
  if (mv <= drownedAboveMv) return { zone: "dense", position: within(denseFromMv, drownedAboveMv) };
  return { zone: "drowned", position: within(drownedAboveMv, 2 * drownedAboveMv) };
}

/** The mode for a voltage. */
export function modeFor(mv: number, settings: CompositionSettings): number[] {
  const { zone, position } = zoneOf(mv, settings);
  if (zone === "dying") return position < 0.5 ? NEARLY_DEAD_MODE : DYING_MODE;
  if (zone === "dense") return DENSE_MODE;
  if (zone === "drowned") return DROWNED_MODE;
  return HEALTHY_MODES[Math.min(HEALTHY_MODES.length - 1, Math.floor(position * HEALTHY_MODES.length))] ?? HEALTHY_MODES[0] ?? [];
}

/** Beats per minute for a voltage and a tempo control (0-1): within the zone's range, slow when dying, fast when drowned. */
export function tempoFor(mv: number, tempo: number, settings: Pick<CompositionSettings, "health" | "tempoBpm">): number {
  const [slowest, fastest] = settings.tempoBpm[zoneOf(mv, settings).zone];
  return slowest + Math.min(1, Math.max(0, tempo)) * (fastest - slowest);
}

/** A step is a scale degree (0 = root, counting up through the mode's octaves) or a rest. */
type Step = number | null;
/** `bar`: the controls the current bar was started with; `stepMs` its pulse. */
type Voice = { steps: Step[]; index: number; nextAtMs: number; bar: VoiceControls; stepMs: number };

const DEGREES_PER_OCTAVE = 7; // a step counts degrees of a seven-note mode
const REST_SHARE = 0.25;

/** Steps from strongest beat to weakest (0, 4, 2, 6, 1, 3, 5, 7 for eight): the order they stay sounding as density falls. */
const strongestFirst = (steps: number): number[] => {
  const strength = (i: number): number => (i === 0 ? Infinity : Math.log2(i & -i));
  return Array.from({ length: steps }, (_, i) => i).sort((a, b) => strength(b) - strength(a) || a - b);
};

export class Composer {
  /** The key the healthy batteries share; the dying and drowned keep its root and colour it their own way. */
  readonly key: { root: number; mode: number[] } = { root: 9, mode: HEALTHY_MODES[2] ?? [] }; // A Dorian
  private readonly voices = new Map<number, Voice>();
  private readonly random: () => number;
  private readonly beatOrder: number[];
  private readonly degrees: number;
  private lastMs: number | undefined;

  constructor(
    private readonly settings: CompositionSettings,
    seed: number,
  ) {
    this.random = rng(hash(seed, 7));
    this.beatOrder = strongestFirst(settings.steps);
    this.degrees = settings.octaves * DEGREES_PER_OCTAVE;
  }

  /** A battery's pattern now (a copy), or undefined before it has played. */
  patternOf(id: number): Step[] | undefined {
    const voice = this.voices.get(id);
    return voice && [...voice.steps];
  }

  /** A 0-1 value as a note across the range, moved to the nearest note of the key a battery at `mv` plays in. */
  inKey(mv: number, value: number): number {
    const { lowestNote, highestNote } = this.settings;
    const wanted = lowestNote + Math.min(1, Math.max(0, value)) * (highestNote - lowestNote);
    const pitchClasses = this.modeOf(mv).map((interval) => (interval + this.key.root) % 12);
    const candidates = Array.from({ length: highestNote - lowestNote + 1 }, (_, i) => lowestNote + i).filter((note) =>
      pitchClasses.includes(note % 12),
    );
    return candidates.reduce((best, note) => (Math.abs(note - wanted) < Math.abs(best - wanted) ? note : best), candidates[0] ?? Math.round(wanted));
  }

  /** Moves time on to `nowMs` and returns the notes that fall due, at their beats. */
  advance(nowMs: number, batteries: readonly BatteryNow[]): NoteEvent[] {
    const elapsedMs = this.lastMs === undefined ? 0 : nowMs - this.lastMs;
    this.lastMs = nowMs;
    this.moveKey(elapsedMs, batteries);
    const notes: NoteEvent[] = [];
    for (const battery of batteries) {
      const voice = this.voiceFor(battery, nowMs);
      while (voice.nextAtMs <= nowMs) {
        const note = this.playStep(battery, voice);
        if (note !== undefined) notes.push(note);
        voice.nextAtMs += voice.stepMs;
        voice.index++;
        if (voice.index === voice.steps.length) {
          voice.index = 0;
          this.startBar(battery, voice, batteries);
          this.evolve(battery, voice, batteries);
        }
      }
    }
    return notes;
  }

  private voiceFor(battery: BatteryNow, nowMs: number): Voice {
    let voice = this.voices.get(battery.id);
    if (voice === undefined) {
      // A new voice starts on its own; a leader's pull is heard from its first bar line.
      const random = rng(hash(battery.id, 11));
      const steps = Array.from({ length: this.settings.steps }, () =>
        random() < REST_SHARE ? null : Math.floor(random() * this.degrees),
      );
      voice = { steps, index: 0, nextAtMs: nowMs, bar: battery.controls, stepMs: 0 };
      this.startBar(battery, voice, []);
      this.voices.set(battery.id, voice);
    }
    return voice;
  }

  /** At a bar line the battery's controls for the whole bar are taken: its tempo (drawn towards its leader's as far as it is pulled), change, borrowing, density, direction. */
  private startBar(battery: BatteryNow, voice: Voice, batteries: readonly BatteryNow[]): void {
    voice.bar = battery.controls;
    const ownBpm = tempoFor(battery.mv, voice.bar.tempo, this.settings);
    const leader = this.leaderOf(battery, batteries);
    const leaderBpm = leader === undefined ? ownBpm : tempoFor(leader.mv, leader.controls.tempo, this.settings);
    voice.stepMs = 60_000 / (ownBpm + (battery.follows?.pull ?? 0) * (leaderBpm - ownBpm));
  }

  /** The battery pulling this one, if it is pulled at all. */
  private leaderOf(battery: BatteryNow, batteries: readonly BatteryNow[]): BatteryNow | undefined {
    const { follows } = battery;
    return follows !== undefined && follows.pull > 0 ? batteries.find((other) => other.id === follows.id) : undefined;
  }

  /** The healthy batteries' average health sets the mode; their key moving moves the root, by a semitone when sharp, a fifth when gentle. */
  private moveKey(elapsedMs: number, batteries: readonly BatteryNow[]): void {
    const healthy = batteries.filter((battery) => {
      const { zone } = zoneOf(battery.mv, this.settings);
      return zone === "healthy" || zone === "dense";
    });
    if (healthy.length > 0) this.key.mode = modeFor(average(healthy.map((battery) => battery.mv)), this.settings);
    const restless = average(batteries.map((battery) => battery.controls["key moving"]));
    const { still, moving } = this.settings.keyChangesPerMinute;
    const perMinute = still + (moving - still) * restless;
    if (this.random() < (perMinute * elapsedMs) / 60_000) {
      const step = restless > 0.5 ? (this.random() < 0.5 ? 1 : -1) : 7;
      this.key.root = (this.key.root + step + 12) % 12;
    }
  }

  /** The dying and drowned colour the shared root their own way; the rest play the shared key. */
  private modeOf(mv: number): readonly number[] {
    const { zone } = zoneOf(mv, this.settings);
    return zone === "dying" || zone === "drowned" ? modeFor(mv, this.settings) : this.key.mode;
  }

  private playStep(battery: BatteryNow, voice: Voice): NoteEvent | undefined {
    const degree = voice.steps[voice.index];
    const sounding = Math.max(1, Math.round(voice.bar.density * voice.steps.length));
    if (degree === null || degree === undefined || this.beatOrder.indexOf(voice.index) >= sounding) return undefined;
    const { velocity, duration, resonance, cutoff, reverb } = battery.controls;
    const [shortest, longest] = this.settings.durationSteps;
    return {
      id: battery.id,
      atMs: voice.nextAtMs,
      note: this.noteFor(degree, this.modeOf(battery.mv)),
      durationMs: (shortest + Math.min(1, Math.max(0, duration)) * (longest - shortest)) * voice.stepMs,
      velocity,
      resonance,
      cutoff,
      reverb,
    };
  }

  private noteFor(degree: number, mode: readonly number[]): number {
    const { lowestNote, highestNote } = this.settings;
    const base = Math.round((lowestNote + highestNote) / 2) - 6 * this.settings.octaves;
    const octave = Math.floor(degree / mode.length);
    let note = base + 12 * octave + (mode[degree % mode.length] ?? 0) + this.key.root;
    while (note > highestNote) note -= 12;
    while (note < lowestNote) note += 12;
    return note;
  }

  /**
   * After each bar: some steps change (as many as it asks); a change borrows a
   * sibling's step or moves one degree its way. A pulled battery borrows more,
   * and mostly from its leader, as far as it is pulled.
   */
  private evolve(battery: BatteryNow, voice: Voice, batteries: readonly BatteryNow[]): void {
    const { change, borrowing, direction } = voice.bar;
    const { still, moving } = this.settings.changesPerBar;
    const changes = still + (moving - still) * change;
    const siblings = batteries.filter((other) => other.id !== battery.id).map((other) => this.voices.get(other.id));
    const leader = this.leaderOf(battery, batteries);
    const pull = leader === undefined ? 0 : (battery.follows?.pull ?? 0);
    const leaderVoice = leader && this.voices.get(leader.id);
    voice.steps = voice.steps.map((step, i) => {
      if (this.random() >= changes / voice.steps.length) return step;
      let sibling = siblings[Math.floor(this.random() * siblings.length)];
      // Only a pulled battery draws on the random once more, so an unpulled one plays exactly as before.
      if (leaderVoice !== undefined && this.random() < pull) sibling = leaderVoice;
      if (sibling !== undefined && this.random() < borrowing + pull * (1 - borrowing)) return sibling.steps[i] ?? step;
      if (step === null) return Math.floor(this.random() * this.degrees);
      return Math.min(this.degrees - 1, Math.max(0, step + (this.random() < direction ? 1 : -1)));
    });
  }
}

const average = (values: readonly number[]): number =>
  values.length === 0 ? 0 : values.reduce((sum, value) => sum + value, 0) / values.length;
