// Turns a session log into a MIDI file of what the listener was sent (npm run
// to-midi -- [session.jsonl] [--out file.mid]): sessionToMidi makes a track
// per battery and layer (health, movement, spike) with each note's CC
// 71/74/91: health on the battery's own channel, all movement on 13, all
// spikes on 14, the batteries' state as CC 102-104 on their health tracks, and
// the choir as CC 20 upwards on 16. One tick per wall-clock ms. Is handed the
// addresses; loads the config only when run from the command line. No OSC.
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { parseArgs } from "node:util";
import { pathToFileURL } from "node:url";
import { loadConfig } from "./config.js";
import { DEFAULT_SESSIONS_DIRECTORY } from "./logger.js";

/** Which logged address is which layer, and how many values the choir has. */
export type SessionAddresses = {
  choir: string;
  choirValues: number;
  health: string;
  movement: string;
  spike: string;
  state: string;
};

type LogLine = { timestamp?: string; address?: string; values?: number[]; outputs?: number[] };
type MidiEvent = { tick: number; bytes: number[] };

const NOTE_LAYERS = ["health", "movement", "spike"] as const;
/** A tick is a millisecond: 500 ticks a quarter note at 120 bpm (500,000 µs a quarter). */
const TICKS_PER_QUARTER = 500;
const MICROSECONDS_PER_QUARTER = 500_000;
/** Channels counted from 0: health on 0-11 (one per battery), movement 12, spike 13, choir 15. */
const BATTERY_CHANNELS = 12;
const LAYER_CHANNEL = { movement: 12, spike: 13 } as const;
const CHOIR_CHANNEL = 15;
const CHOIR_FIRST_CONTROL = 20;
const SOUND_CONTROLS = [71, 74, 91]; // resonance, cutoff, reverb, as the note message orders them
const STATE_CONTROLS = { health: 102, movement: 103, activity: 104 };
/** At the same tick: note-offs first, so a repeated note is not cut short; then controls; then note-ons. */
const ORDER: Record<number, number> = { 0x8: 0, 0xb: 1, 0x9: 2 };

const midiValue = (value: number): number => Math.max(0, Math.min(127, Math.round(value)));

function readLines(text: string): LogLine[] {
  return text
    .split("\n")
    .map((line, index) => ({ line: line.trim(), number: index + 1 }))
    .filter(({ line }) => line !== "")
    .map(({ line, number }) => {
      try {
        return JSON.parse(line) as LogLine;
      } catch {
        throw new Error(`line ${number} is not JSON: is this a session log (data/sessions/*.jsonl)?`);
      }
    });
}

const variableLength = (value: number): number[] => {
  const bytes = [value & 0x7f];
  for (let rest = value >> 7; rest > 0; rest >>= 7) bytes.unshift((rest & 0x7f) | 0x80);
  return bytes;
};
const text = (value: string): number[] => [...Buffer.from(value, "utf8")];
const uint32 = (value: number): number[] => [(value >>> 24) & 0xff, (value >>> 16) & 0xff, (value >>> 8) & 0xff, value & 0xff];

function trackChunk(name: string, events: readonly MidiEvent[], first: number[] = []): number[] {
  const sorted = [...events].sort(
    (a, b) => a.tick - b.tick || (ORDER[(a.bytes[0] ?? 0) >> 4] ?? 1) - (ORDER[(b.bytes[0] ?? 0) >> 4] ?? 1),
  );
  const body: number[] = [0, 0xff, 0x03, ...variableLength(text(name).length), ...text(name), ...first];
  let previous = 0;
  for (const { tick, bytes } of sorted) {
    body.push(...variableLength(tick - previous), ...bytes);
    previous = tick;
  }
  body.push(0, 0xff, 0x2f, 0);
  return [...text("MTrk"), ...uint32(body.length), ...body];
}

/** The MIDI file (format 1) for a session log's text. Throws, naming the line, on a file that is not one. */
export function sessionToMidi(log: string, addresses: SessionAddresses): Uint8Array {
  const lines = readLines(log);
  const startMs = Date.parse(lines.find((line) => line.timestamp !== undefined)?.timestamp ?? "");
  const tickOf = (line: LogLine): number => Math.max(0, Math.round(Date.parse(line.timestamp ?? "") - startMs));

  const layerOf = new Map<string, (typeof NOTE_LAYERS)[number]>(NOTE_LAYERS.map((layer) => [addresses[layer], layer]));
  const ids = [
    ...new Set(lines.filter((line) => line.address !== undefined && line.values !== undefined).map((line) => line.values?.[0] ?? 0)),
  ].sort((a, b) => a - b);
  const channelOf = (id: number): number => ids.indexOf(id) % BATTERY_CHANNELS;

  const tracks = new Map<string, MidiEvent[]>();
  const add = (track: string, tick: number, bytes: number[]): void => {
    const events = tracks.get(track) ?? [];
    events.push({ tick, bytes });
    tracks.set(track, events);
  };
  const lastSent = new Map<string, number>();
  /** Writes a controller only when its value changes, so curves sent 20 times a second stay small. */
  const control = (track: string, tick: number, channel: number, number: number, value: number): void => {
    const key = `${track} ${number}`;
    if (lastSent.get(key) === value) return;
    lastSent.set(key, value);
    add(track, tick, [0xb0 | channel, number, value]);
  };

  for (const line of lines) {
    const tick = tickOf(line);
    if (line.outputs !== undefined && line.address === undefined) {
      line.outputs.slice(0, addresses.choirValues).forEach((value, index) =>
        control("choir", tick, CHOIR_CHANNEL, CHOIR_FIRST_CONTROL + index, midiValue(127 * value)),
      );
      continue;
    }
    const values = line.values ?? [];
    const [id = 0] = values;
    const channel = channelOf(id);
    if (line.address === addresses.state) {
      const [, , zone = 0, position = 0, movement = 0, activity = 0] = values;
      const track = `health ${id}`;
      control(track, tick, channel, STATE_CONTROLS.health, midiValue((127 * (zone + position)) / 4));
      control(track, tick, channel, STATE_CONTROLS.movement, midiValue(127 * movement));
      control(track, tick, channel, STATE_CONTROLS.activity, midiValue(127 * activity));
      continue;
    }
    const layer = layerOf.get(line.address ?? "");
    if (layer === undefined) continue;
    const [, note = 0, velocity = 0, durationMs = 0, ...sound] = values;
    const track = `${layer} ${id}`;
    const noteChannel = layer === "health" ? channel : LAYER_CHANNEL[layer];
    SOUND_CONTROLS.forEach((number, index) => add(track, tick, [0xb0 | noteChannel, number, midiValue(sound[index] ?? 0)]));
    add(track, tick, [0x90 | noteChannel, midiValue(note), Math.max(1, midiValue(velocity))]);
    add(track, tick + Math.max(1, Math.round(durationMs)), [0x80 | noteChannel, midiValue(note), 0]);
  }

  const names = [
    ...NOTE_LAYERS.flatMap((layer) => ids.map((id) => `${layer} ${id}`)),
    "choir",
  ].filter((name) => tracks.has(name));
  const conductor = trackChunk("standing wave machine", [], [0, 0xff, 0x51, 3, ...uint32(MICROSECONDS_PER_QUARTER).slice(1)]);
  const chunks = [conductor, ...names.map((name) => trackChunk(name, tracks.get(name) ?? []))];
  const header = [...text("MThd"), ...uint32(6), 0, 1, (chunks.length >> 8) & 0xff, chunks.length & 0xff, TICKS_PER_QUARTER >> 8, TICKS_PER_QUARTER & 0xff];
  return Uint8Array.from([...header, ...chunks.flat()]);
}

function latestSession(): string {
  const [latest] = readdirSync(DEFAULT_SESSIONS_DIRECTORY)
    .filter((name) => name.endsWith(".jsonl"))
    .sort()
    .reverse();
  if (latest === undefined) throw new Error(`no session logs in ${DEFAULT_SESSIONS_DIRECTORY}`);
  return join(DEFAULT_SESSIONS_DIRECTORY, latest);
}

async function main(): Promise<void> {
  try {
    const { values, positionals } = parseArgs({ options: { out: { type: "string" } }, allowPositionals: true });
    const file = positionals[0] ?? latestSession();
    const out = values.out ?? file.replace(/\.jsonl$/, "") + ".mid";
    const { output, outputCount } = await loadConfig();
    const midi = sessionToMidi(readFileSync(file, "utf8"), {
      choir: output.address,
      choirValues: outputCount,
      health: output.healthAddress,
      movement: output.movementAddress,
      spike: output.spikeAddress,
      state: output.stateAddress,
    });
    writeFileSync(out, midi);
    console.log(`${file} -> ${out}`);
  } catch (error) {
    console.error(`ERROR: ${(error as Error).message}`);
    process.exit(1);
  }
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) await main();
