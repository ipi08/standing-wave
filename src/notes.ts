// Note messages: noteMessage (the eight numbers every note message carries),
// toMidi (0-1 as the 0-127 everything sent to RNBO uses), durationFor (a 0-1
// duration as ms) and URGES (the battery model's outputs that decide
// movement and spike notes). Health notes are composed in composition.ts.
// Pure; no config, engine or OSC.
import type { NamedInput } from "./measurements/index.js";

export type NoteSettings = {
  lowestNote: number;
  highestNote: number;
  /** Movement and spike notes last from shortest to longest ms, as the battery's duration control says. */
  durationMs: [number, number];
  /** How often each battery's movement notes are sent (wall-clock ms). */
  everyMs: number;
};

/** How a note sounds, each 0-1: velocity, pitch bend (0.5 = none), resonance, cutoff, reverb. */
export type Sound = { velocity: number; bend: number; resonance: number; cutoff: number; reverb: number };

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

/** id, note, velocity, duration ms, pitch bend (64 = none), resonance (CC 71), cutoff (CC 74), reverb (CC 91); all 0-127 but the id and duration. */
export function noteMessage(id: number, note: number, durationMs: number, sound: Sound): number[] {
  const { velocity, bend, resonance, cutoff, reverb } = sound;
  return [id, note, toMidi(velocity), Math.round(durationMs), toMidi(bend), toMidi(resonance), toMidi(cutoff), toMidi(reverb)];
}
