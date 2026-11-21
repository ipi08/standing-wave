// Note messages: noteFor (a 0-1 value spread over the configured notes, for
// movement and spike notes), noteMessage (the eight numbers every note
// message carries) and toMidi (0-1 as the 0-127 everything sent to RNBO
// uses). Health notes are composed in composition.ts. Pure; no config or OSC.

export type NoteSettings = {
  /** How often each battery's movement notes are sent (wall-clock ms). */
  everyMs: number;
  /** How long each note lasts; the listener schedules its note-off. */
  durationMs: number;
  lowestNote: number;
  highestNote: number;
  /** Sent unchanged in every note until something drives them: pitch bend 0-127 (64 = none), CCs 0-127. */
  fixed: { pitchBend: number; resonance: number; cutoff: number; reverb: number };
};

const clamp = (value: number, low: number, high: number): number => Math.min(high, Math.max(low, value));

/** 0-1 as a whole number 0-127, the range of every value sent to RNBO. */
export const toMidi = (value: number): number => Math.round(127 * clamp(value, 0, 1));

/** 0-1 spread evenly over lowestNote..highestNote, rounded to a whole note. */
export function noteFor(value: number, settings: NoteSettings): number {
  const { lowestNote, highestNote } = settings;
  return Math.round(lowestNote + clamp(value, 0, 1) * (highestNote - lowestNote));
}

/** id, note, velocity (from a 0-1 value), duration ms, pitch bend, resonance (CC 71), cutoff (CC 74), reverb (CC 91). */
export function noteMessage(
  id: number,
  note: number,
  loudness: number,
  settings: NoteSettings,
  durationMs = settings.durationMs,
): number[] {
  const { pitchBend, resonance, cutoff, reverb } = settings.fixed;
  return [id, note, toMidi(loudness), Math.round(durationMs), pitchBend, resonance, cutoff, reverb];
}
