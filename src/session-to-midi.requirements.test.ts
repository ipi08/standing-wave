// Requirements for npm run to-midi: a session log becomes a MIDI file that
// holds what was sent to the listener, so it can be seen and heard in any DAW.
import { describe, expect, it } from "vitest";
import { sessionToMidi, type SessionAddresses } from "./session-to-midi.js";

const ADDRESSES: SessionAddresses = {
  choir: "/choir",
  choirValues: 2,
  health: "/health",
  movement: "/movement",
  spike: "/spike",
  state: "/state",
};

type Event = { tick: number; status: number; data: number[] };
type Track = { name: string; events: Event[] };

/** Reads back the parts of a MIDI file the requirements talk about. */
function readMidi(bytes: Uint8Array): { division: number; tempo: number; tracks: Track[] } {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const text = (at: number, length: number): string => String.fromCharCode(...bytes.subarray(at, at + length));
  expect(text(0, 4)).toBe("MThd");
  expect(view.getUint16(8)).toBe(1);
  const division = view.getUint16(12);
  let at = 14;
  let tempo = 0;
  const tracks: Track[] = [];
  while (at < bytes.length) {
    expect(text(at, 4)).toBe("MTrk");
    const end = at + 8 + view.getUint32(at + 4);
    at += 8;
    const track: Track = { name: "", events: [] };
    let tick = 0;
    const length = (): number => {
      let value = 0;
      let byte: number;
      do {
        byte = bytes[at++] ?? 0;
        value = (value << 7) | (byte & 0x7f);
      } while (byte & 0x80);
      return value;
    };
    while (at < end) {
      tick += length();
      const status = bytes[at++] ?? 0;
      if (status === 0xff) {
        const type = bytes[at++] ?? 0;
        const size = length();
        if (type === 0x03) track.name = text(at, size);
        if (type === 0x51) tempo = ((bytes[at] ?? 0) << 16) | ((bytes[at + 1] ?? 0) << 8) | (bytes[at + 2] ?? 0);
        at += size;
      } else {
        const size = (status & 0xf0) === 0xc0 || (status & 0xf0) === 0xd0 ? 1 : 2;
        track.events.push({ tick, status, data: [...bytes.subarray(at, at + size)] });
        at += size;
      }
    }
    tracks.push(track);
  }
  return { division, tempo, tracks };
}

const at = (ms: number): string => new Date(Date.UTC(2026, 10, 21, 18, 0, 0, ms)).toISOString();
const SESSION = [
  { names: { measurements: ["a"], outputs: ["group output 1", "group output 2"] } },
  { timestamp: at(0), simulatedTimeMs: 0, measurements: [0], outputs: [0.5, 1] },
  { timestamp: at(0), simulatedTimeMs: 0, address: "/state", values: [11, 550, 1, 0.5, 0.25, 0.1] },
  { timestamp: at(100), simulatedTimeMs: 6000, address: "/health", values: [11, 60, 100, 250, 10, 20, 30] },
  { timestamp: at(200), simulatedTimeMs: 12000, address: "/movement", values: [12, 62, 90, 500, 0, 0, 0] },
  { timestamp: at(300), simulatedTimeMs: 18000, address: "/spike", values: [11, 72, 127, 1000, 0, 0, 0] },
  { timestamp: at(300), simulatedTimeMs: 18000, address: "/health", values: [12, 64, 80, 100, 0, 0, 0] },
  { timestamp: at(400), simulatedTimeMs: 24000, measurements: [0], outputs: [0.5, 0] },
]
  .map((line) => JSON.stringify(line))
  .join("\n");

describe("a session log as a MIDI file", () => {
  const midi = readMidi(sessionToMidi(SESSION, ADDRESSES));
  const track = (name: string): Track => {
    const found = midi.tracks.find((candidate) => candidate.name === name);
    expect(found, `track "${name}"`).toBeDefined();
    return found as Track;
  };
  const notes = (name: string): Event[] => track(name).events.filter(({ status }) => status >> 4 === 0x9);
  const offs = (name: string): Event[] => track(name).events.filter(({ status }) => status >> 4 === 0x8);
  const controls = (name: string, control: number): Event[] =>
    track(name).events.filter(({ status, data }) => status >> 4 === 0xb && data[0] === control);

  it("counts one tick per millisecond of wall-clock time, as the listener heard it", () => {
    expect(midi.tempo * 1).toBe(midi.division * 1000);
    expect(notes("health 11")[0]?.tick).toBe(100);
  });

  it("gives each battery a track per layer, health first, then movement, then spike, then the choir", () => {
    expect(midi.tracks.map(({ name }) => name).filter(Boolean)).toEqual([
      "standing wave machine",
      "health 11",
      "health 12",
      "movement 12",
      "spike 11",
      "choir",
    ]);
  });

  it("plays each note with its pitch, velocity and length", () => {
    expect(notes("health 11")).toEqual([{ tick: 100, status: 0x90, data: [60, 100] }]);
    expect(offs("health 11")).toEqual([{ tick: 350, status: 0x80, data: [60, 0] }]);
    expect(notes("spike 11")[0]?.data).toEqual([72, 127]);
    expect(offs("spike 11")[0]?.tick).toBe(1300);
  });

  it("sets each note's sound controls just before it, and sends no pitch bend", () => {
    const health = track("health 11").events.filter(({ tick }) => tick === 100);
    expect(health.map(({ status, data }) => [status >> 4, ...data])).toEqual([
      [0xb, 71, 10],
      [0xb, 74, 20],
      [0xb, 91, 30],
      [0x9, 60, 100],
    ]);
    expect(midi.tracks.flatMap(({ events }) => events).some(({ status }) => status >> 4 === 0xe)).toBe(false);
  });

  it("plays each battery's health on its own MIDI channel, all movement on 13, all spikes on 14, the choir on 16", () => {
    expect((notes("health 11")[0]?.status ?? 0) & 0x0f).toBe(0);
    expect((notes("health 12")[0]?.status ?? 0) & 0x0f).toBe(1);
    expect(track("movement 12").events.every(({ status }) => (status & 0x0f) === 12)).toBe(true);
    expect(track("spike 11").events.every(({ status }) => (status & 0x0f) === 13)).toBe(true);
    expect((controls("choir", 20)[0]?.status ?? 0) & 0x0f).toBe(15);
  });

  it("draws the choir's values as controller curves, CC 20 upwards, as 0-127, only where they change", () => {
    expect(controls("choir", 20).map(({ tick, data }) => [tick, data[1]])).toEqual([[0, 64]]);
    expect(controls("choir", 21).map(({ tick, data }) => [tick, data[1]])).toEqual([
      [0, 127],
      [400, 0],
    ]);
  });

  it("draws each battery's state under its health notes: health across the zones, movement and activity", () => {
    expect(controls("health 11", 102)[0]?.data[1]).toBe(Math.round(127 * (1.5 / 4)));
    expect(controls("health 11", 103)[0]?.data[1]).toBe(32);
    expect(controls("health 11", 104)[0]?.data[1]).toBe(13);
  });

  it("refuses a file that is not a session log", () => {
    expect(() => sessionToMidi("not json", ADDRESSES)).toThrow(/line 1/);
  });
});
