// Turns battery values into MIDI-style notes: healthNote (a note from the
// voltage, one register per health zone: dying, healthy, dense, drowned),
// noteFor (a 0-1 value spread over the configured notes) and noteMessage
// (the eight numbers every note message carries). Pure; no config or OSC.

export type NoteSettings = {
  /** How often each battery's health and movement notes are sent (wall-clock ms). */
  everyMs: number;
  /** How long each note lasts; the listener schedules its note-off. */
  durationMs: number;
  lowestNote: number;
  highestNote: number;
  /** Health zones by voltage: dying below dyingBelowMv, dense from denseFromMv, drowned above drownedAboveMv. */
  health: { dyingBelowMv: number; denseFromMv: number; drownedAboveMv: number };
  /** Sent unchanged in every note until something drives them: pitch bend 0-16383 (8192 = none), CCs 0-127. */
  fixed: { pitchBend: number; resonance: number; cutoff: number; reverb: number };
};

const clamp = (value: number, low: number, high: number): number => Math.min(high, Math.max(low, value));

/** 0-1 spread evenly over lowestNote..highestNote, rounded to a whole note. */
export function noteFor(value: number, settings: NoteSettings): number {
  const { lowestNote, highestNote } = settings;
  return Math.round(lowestNote + clamp(value, 0, 1) * (highestNote - lowestNote));
}

/**
 * The note for a voltage. The note range is split into four equal registers,
 * one per zone, and the voltage's place within its zone picks the note in it.
 * Dying runs from 0 mV; drowned runs up to twice its threshold.
 */
export function healthNote(mv: number, settings: NoteSettings): number {
  const { dyingBelowMv, denseFromMv, drownedAboveMv } = settings.health;
  const zones = [
    [0, dyingBelowMv],
    [dyingBelowMv, denseFromMv],
    [denseFromMv, drownedAboveMv],
    [drownedAboveMv, 2 * drownedAboveMv],
  ] as const;
  const zone = zones.reduce((found, [from], index) => (mv >= from ? index : found), 0);
  const [from, to] = zones[zone] ?? [0, 1];
  return noteFor((zone + clamp((mv - from) / (to - from), 0, 1)) / zones.length, settings);
}

/** id, note, velocity (from a 0-1 value), duration ms, pitch bend, resonance (CC 71), cutoff (CC 74), reverb (CC 91). */
export function noteMessage(id: number, note: number, loudness: number, settings: NoteSettings): number[] {
  const { pitchBend, resonance, cutoff, reverb } = settings.fixed;
  return [id, note, Math.round(127 * clamp(loudness, 0, 1)), settings.durationMs, pitchBend, resonance, cutoff, reverb];
}
