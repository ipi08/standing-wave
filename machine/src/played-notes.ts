// What each battery has just played, as inputs for the battery model so it
// can phrase (PLAYED_INPUTS, PlayedNotes): its health as one 0-1 across the
// zones, time since its last note and its last accent (a movement or spike
// note), how high and loud its last note was, and how many notes it played
// lately. Pure: time is handed in; no config, engine or OSC.
import { healthOf, type CompositionSettings } from "./composition.js";
import type { NamedInput } from "./measurements/index.js";

export type PlayedNotesSettings = Pick<CompositionSettings, "health" | "lowestNote" | "highestNote"> & {
  /** "since last note" and "since last accent" reach 1 after this long. */
  sinceLastNoteFullMs: number;
  /** How far back "notes lately" counts, and how many notes count as 1. */
  notesLatelyMs: number;
  notesLatelyFull: number;
};

/** The inputs' names and their values in an unremarkable moment (for situations that do not set them). */
export const PLAYED_INPUTS = [
  { name: "health", neutral: 0.375 },
  { name: "since last note", neutral: 0.2 },
  { name: "since last accent", neutral: 1 },
  { name: "last note height", neutral: 0.5 },
  { name: "last note loudness", neutral: 0.6 },
  { name: "notes lately", neutral: 0.3 },
] as const satisfies readonly NamedInput[];

type Played = { atMs: number; note: number; loudness: number; accent: boolean };

export class PlayedNotes {
  private readonly byBattery = new Map<number, Played[]>();

  constructor(private readonly settings: PlayedNotesSettings) {}

  /** Records a note battery `id` played: `loudness` 0-1; `accent` for a movement or spike note. */
  played(id: number, atMs: number, note: number, loudness: number, accent: boolean): void {
    const notes = this.byBattery.get(id) ?? [];
    notes.push({ atMs, note, loudness, accent });
    this.byBattery.set(id, notes);
  }

  /** The inputs for battery `id` at `nowMs` with voltage `mv`, in PLAYED_INPUTS order. */
  inputs(id: number, nowMs: number, mv: number): number[] {
    const { lowestNote, highestNote, sinceLastNoteFullMs, notesLatelyMs, notesLatelyFull } = this.settings;
    const notes = (this.byBattery.get(id) ?? []).filter((note) => note.atMs > nowMs - notesLatelyMs);
    this.byBattery.set(id, notes);
    const since = (note: Played | undefined): number =>
      note === undefined ? 1 : Math.min(1, (nowMs - note.atMs) / sinceLastNoteFullMs);
    const last = notes.at(-1);
    const { zone, position } = healthOf(mv, this.settings);
    return [
      (zone + position) / 4,
      since(last),
      since(notes.filter((note) => note.accent).at(-1)),
      last === undefined ? 0.5 : (last.note - lowestNote) / (highestNote - lowestNote),
      last?.loudness ?? 0,
      Math.min(1, notes.length / notesLatelyFull),
    ];
  }
}
