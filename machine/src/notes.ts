// Note messages: noteMessage (the NOTE_LENGTH numbers every note message carries),
// toMidi (0-1 as the 0-127 everything sent to RNBO uses), durationFor (a 0-1
// duration as ms), URGES (the battery model's outputs that decide movement
// and spike notes) and the rules on them: movementNoteDue, movementFreeAtMs
// and spikeNoteWanted. Nothing plays while an urge is at or below the floor.
// Health notes are composed in composition.ts.
// Pure; no config, engine or OSC.
import type { NamedInput } from "./measurements/index.js";

export type NoteSettings = {
  lowestNote: number;
  highestNote: number;
  /** Movement and spike notes last from shortest to longest ms, as the battery's duration control says. */
  durationMs: [number, number];
  /** 0-1: an urge at or below this plays nothing. */
  urgeFloor: number;
  /** A battery's next movement note waits at least this long after its last one starts. */
  movementGapMs: number;
};

/** How a note sounds, each 0-1: velocity, resonance, cutoff, reverb. */
export type Sound = { velocity: number; resonance: number; cutoff: number; reverb: number };

/** The battery model's outputs that decide whether a movement or a spike note plays, 0 = none. */
export const URGES = [
  { name: "movement urge", neutral: 0 },
  { name: "spike urge", neutral: 0 },
] as const satisfies readonly NamedInput[];

const clamp = (value: number, low: number, high: number): number => Math.min(high, Math.max(low, value));

/** 0-1 as a whole number 0-127, the range of every value sent to RNBO. */
export const toMidi = (value: number): number => Math.round(127 * clamp(value, 0, 1));

/** A 0-1 duration as ms between the shortest and longest movement or spike note. */
export function durationFor(duration: number, settings: Pick<NoteSettings, "durationMs">): number {
  const [shortest, longest] = settings.durationMs;
  return shortest + clamp(duration, 0, 1) * (longest - shortest);
}

/** How many numbers every note message carries. */
export const NOTE_LENGTH = 7;

/** id, note, velocity, duration ms, resonance (CC 71), cutoff (CC 74), reverb (CC 91); all 0-127 but the id and duration. */
export function noteMessage(id: number, note: number, durationMs: number, sound: Sound): number[] {
  const { velocity, resonance, cutoff, reverb } = sound;
  return [id, note, toMidi(velocity), Math.round(durationMs), toMidi(resonance), toMidi(cutoff), toMidi(reverb)];
}

/** A movement note is due when the urge is above the floor and the battery's last movement note has finished. */
export function movementNoteDue(urge: number, nowMs: number, lastEndsAtMs: number, urgeFloor: number): boolean {
  return urge > urgeFloor && nowMs >= lastEndsAtMs;
}

/** When a battery may play its next movement note: after this one ends, and no sooner than the gap. */
export function movementFreeAtMs(nowMs: number, durationMs: number, settings: Pick<NoteSettings, "movementGapMs">): number {
  return nowMs + Math.max(durationMs, settings.movementGapMs);
}

/** A spike becomes a note only when the battery's spike urge, hearing that spike, is above the floor. */
export function spikeNoteWanted(urge: number, urgeFloor: number): boolean {
  return urge > urgeFloor;
}
