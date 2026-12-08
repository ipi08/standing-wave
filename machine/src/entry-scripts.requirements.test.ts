// Smoke tests for the entry scripts, end to end through their real parts with
// test settings (never the configured ones): train builds both models from a
// plan; run-rapidlib replays a recording to the end, sending all three layers
// and logging; record saves live boards' messages to a CSV that replays.
import { createSocket, type Socket } from "node:dgram";
import { mkdtempSync, readFileSync, readdirSync, rmSync, utimesSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Client, Message, decode } from "node-osc";
import { afterEach, describe, expect, it } from "vitest";
import type { Config } from "./config.js";
import { startRecording } from "./record.js";
import { BATTERY_OUTPUTS } from "./rapidlib-models.js";
import { startRapidLibRun } from "./run-rapidlib.js";
import { SECOND, csvHeader, formatCsvRow, parseCsv } from "./signal/index.js";
import { trainFromPlan, whyTrain } from "./train.js";

let directory = "";
const inDirectory = (name: string): string => join(directory, name);
afterEach(() => rmSync(directory, { recursive: true, force: true }));

/** Settings small enough to settle in seconds; files in a fresh directory. */
function testConfig(outputPort = 7400): Config {
  directory = mkdtempSync(join(tmpdir(), "standing-wave-machine-entry-"));
  return {
    readingIntervalMs: 50,
    channelMeasurements: [
      { name: "stirred up now", type: "spread", everyMs: 0, memoryMs: 2 * SECOND },
      { name: "runs", type: "crossings", everyMs: 0, thresholdMemoryMs: 2 * SECOND, windowMs: 2 * SECOND },
    ],
    choirMeasurements: [],
    spikes: { thresholdMemoryMs: 2 * SECOND, deviations: 2.5, fullStrengthDeviations: 4, confirmWithinMs: SECOND, unconfirmedConfidence: 0.5, fadeMs: 2 * SECOND },
    sendRateHz: 20,
    outputCount: 2,
    brokenBatteries: "fillIn",
    delta: {
      nowMemoryMs: 2 * SECOND,
      courseMemoryMs: 4 * SECOND,
      usualMemoryMs: 10 * SECOND,
      rogueFrom: 4,
      rogueFull: 8,
      reachMv: 30,
      joinMs: 5 * SECOND,
      washMs: 20 * SECOND,
      currentWashes: 4,
      captureChance: 0.3,
    },
    liveInput: { host: "127.0.0.1", port: 0, channels: [{ lilygoBatteryId: "/sw/001a", oscId: 11 }, { lilygoBatteryId: "/sw/001b", oscId: 12 }], ignore: ["scene"] },
    lessons: { choir: inDirectory("choir.json"), battery: inDirectory("battery.json"), deltaChoir: inDirectory("delta-choir.json"), deltaBattery: inDirectory("delta-battery.json") },
    output: {
      host: "127.0.0.1",
      port: outputPort,
      address: "/standing-wave-machine/choir",
      choirGlideMs: 0,
      stateAddress: "/standing-wave-machine/battery/state",
      stateEveryMs: 250,
      healthAddress: "/standing-wave-machine/battery/health",
      movementAddress: "/standing-wave-machine/battery/movement",
      spikeAddress: "/standing-wave-machine/spike",
    },
    notes: {
      urgeFloor: 0.2,
      movementGapMs: 1_000,
      lowestNote: 36,
      highestNote: 96,
      durationMs: [150, 4_000],
      history: { sinceLastNoteFullMs: 8_000, notesLatelyMs: 30_000, notesLatelyFull: 16 },
    },
    // A fast tempo, so a one-second run hears the health patterns.
    composition: {
      steps: 8,
      octaves: 2,
      health: { dyingBelowMv: 200, denseFromMv: 800, drownedAboveMv: 1_000 },
      tempoBpm: { dying: [600, 600], healthy: [600, 600], dense: [600, 600], drowned: [600, 600] },
      changesPerBar: { still: 0.05, moving: 0.8 },
      keyChangesPerMinute: { still: 0.2, moving: 6 },
      durationSteps: [0.25, 4],
      movementInput: "stirred up now",
    },
  };
}

/**
 * 10 s of two batteries at 50 ms: steady, then the first (/sw/001a) jumps (a
 * spike the board also reports) at 6 s. Its first line names each column's board channel, as npm run record writes.
 */
function writeRecording(brokenBattery2 = false, namesChannels = true): string {
  const file = inDirectory("recording.csv");
  const rows = Array.from({ length: 200 }, (_, i) => {
    const jump = i === 120 ? 5 : 0;
    const frame = { t: i * 50, channels: [550 + (i % 2) * 0.2 + jump, 560 - (i % 3) * 0.2] };
    return formatCsvRow(frame, ["0.2", "0.4", String(i === 121 ? 1 : 0), "0", brokenBattery2 ? "ch2" : ""]);
  });
  const names = namesChannels ? ["# ch1=/sw/001a ch2=/sw/001b"] : [];
  writeFileSync(file, [...names, csvHeader(2, ["act_ch1", "act_ch2", "spike_ch1", "spike_ch2", "stand_ins"]), ...rows].join("\n"));
  return file;
}

/** `urge`: what the battery model learns for both note urges, everywhere. */
function writePlan(recording: string, urge = 0.9): string {
  const plan = inDirectory("plan.json");
  writeFileSync(
    plan,
    JSON.stringify({
      lessonsPerSecond: 2,
      recordings: [
        {
          file: recording,
          stretches: [
            { from: "0:03", to: "0:05", choirOutputs: [0.2, 0.8] },
            { from: "0:06", to: "0:08", choirOutputs: [0.9, 0.1], channel: "ch1", batteryOutputs: { "movement urge": urge, "spike urge": urge } },
          ],
        },
      ],
      situations: [
        { situation: "at rest", battery: {}, batteryOutputs: { "movement urge": urge, "spike urge": urge } },
      ],
      // The delta's own models learn from the delta's inputs alone.
      delta: [
        { situation: "a solo", battery: { rogue: 0.9, "leader rogue": 0.2, pull: 0 }, batteryOutputs: { "movement urge": urge, "spike urge": urge } },
        { situation: "a solo, for the choir", choir: { "lead strength": 0.9, "leaders apart": 0, current: 0.1, delta: 0.3 }, choirOutputs: [0.5, 0.5] },
      ],
    }),
  );
  return plan;
}

/** Collects every OSC message arriving on a free port, by address. */
async function listen(): Promise<{ socket: Socket; port: number; received: Map<string, number[][]> }> {
  const socket = createSocket("udp4");
  const received = new Map<string, number[][]>();
  socket.on("message", (packet) => {
    const message = decode(packet) as { address: string; args: { value: number }[] };
    received.set(message.address, [...(received.get(message.address) ?? []), message.args.map((arg) => arg.value)]);
  });
  await new Promise<void>((resolve) => socket.bind(0, "127.0.0.1", resolve));
  return { socket, port: socket.address().port, received };
}

const quiet = { print: () => {} };

describe("train", () => {
  it("trains both models from a plan's recording stretches and situations, and saves their lessons", async () => {
    const config = testConfig();
    const result = await trainFromPlan(writePlan(writeRecording()), config, quiet);
    // 2 s × 2 per second, twice; each situation × 10; the delta's situations teach only the delta's models.
    expect(result).toEqual({ choir: 8, battery: 4 + 10, deltaChoir: 10, deltaBattery: 10 });
    expect(JSON.parse(readFileSync(config.lessons.choir, "utf8")).lessons).toHaveLength(8);
    expect(JSON.parse(readFileSync(config.lessons.battery, "utf8")).lessons).toHaveLength(14);
    expect(JSON.parse(readFileSync(config.lessons.deltaBattery, "utf8")).lessons).toHaveLength(10);
  });
});

describe("train --if-needed (the installation trains at start only when it must)", () => {
  it("does not train while the lessons fit the program and are newer than the plan", async () => {
    const config = testConfig();
    const plan = writePlan(writeRecording());
    await trainFromPlan(plan, config, quiet);
    expect(whyTrain(plan, config)).toBeUndefined();
  });

  it("trains when a lessons file is missing", () => {
    const config = testConfig();
    expect(whyTrain(writePlan(writeRecording()), config)).toMatch(/no choir lessons/);
  });

  it("trains when the plan changed after the lessons were made", async () => {
    const config = testConfig();
    const plan = writePlan(writeRecording());
    await trainFromPlan(plan, config, quiet);
    const later = new Date(Date.now() + 60_000);
    utimesSync(plan, later, later);
    expect(whyTrain(plan, config)).toMatch(/plan changed/);
  });

  it("trains when the lessons were made for other inputs (the code changed what the models hear)", async () => {
    const config = testConfig();
    const plan = writePlan(writeRecording());
    await trainFromPlan(plan, config, quiet);
    const changed = { ...config, channelMeasurements: config.channelMeasurements.slice(0, 1) };
    expect(whyTrain(plan, changed)).toMatch(/do not fit/);
  });
});

describe("run-rapidlib", () => {
  it("replays a recording to the end, sending spikes, every battery and the group, and logging each tick", async () => {
    const listener = await listen();
    try {
      const config = testConfig(listener.port);
      const recording = writeRecording();
      await trainFromPlan(writePlan(recording), config, quiet);
      const sessions = inDirectory("sessions");
      await (await startRapidLibRun({ mode: "replay", speed: 10, file: recording }, config, { ...quiet, sessionsDirectory: sessions })).finished;
      await new Promise((resolve) => setTimeout(resolve, 100)); // let the last packets land

      const group = listener.received.get("/standing-wave-machine/choir") ?? [];
      const batteries = listener.received.get("/standing-wave-machine/battery/health") ?? [];
      const movement = listener.received.get("/standing-wave-machine/battery/movement") ?? [];
      expect(group.length).toBeGreaterThan(5);
      expect(group.every((outputs) => outputs.length === 2 && outputs.every((v) => Number.isInteger(v) && v >= 0 && v <= 127))).toBe(true);
      // Each battery is sent with its configured id: /sw/001a is 11, /sw/001b is 12.
      expect(new Set(batteries.map(([battery]) => battery))).toEqual(new Set([11, 12]));
      // Every note: id, note, velocity, duration, resonance, cutoff, reverb; all but id and duration 0-127.
      const midi = (message: number[]) => [message[1], message[2], ...message.slice(4)].every((v) => Number.isInteger(v) && (v ?? -1) >= 0 && (v ?? 128) <= 127);
      for (const notes of [batteries, movement]) {
        expect(notes.every((message) => message.length === 7 && midi(message))).toBe(true);
        expect(notes.every(([, , , durationMs]) => (durationMs ?? 0) > 0)).toBe(true);
      }
      // Health notes are the composer's: events on each battery's beats, in the configured range.
      expect(new Set(batteries.map(([battery]) => battery))).toEqual(new Set([11, 12]));
      expect(batteries.every(([, pitch]) => (pitch ?? 0) >= 36 && (pitch ?? 0) <= 96)).toBe(true);
      // The state stream: id, mV, zone (1 = healthy), position in the zone, movement, board activity.
      const state = listener.received.get("/standing-wave-machine/battery/state") ?? [];
      expect(state.find(([battery]) => battery === 11)).toEqual([11, expect.any(Number), 1, expect.any(Number), expect.any(Number), expect.any(Number)]);
      expect(new Set(movement.map(([battery]) => battery))).toEqual(new Set([11, 12]));
      expect(listener.received.get("/standing-wave-machine/spike")?.[0]).toEqual([11, ...Array.from({ length: 6 }, () => expect.any(Number))]); // /sw/001a

      const [log] = readdirSync(sessions);
      const lines = readFileSync(join(sessions, log ?? ""), "utf8").trim().split("\n");
      // The first line names every value the lines after it carry, in order.
      expect(JSON.parse(lines[0] ?? "{}")).toEqual({
        names: {
          measurements: ["stirred up now average", "runs average", "stirred up now difference", "runs difference", "spike strength", "spike confidence"],
          outputs: ["choir output 1", "choir output 2", ...[11, 12].flatMap((id) => BATTERY_OUTPUTS.map(({ name }) => `battery ${id} ${name}`))],
        },
      });
      const tick = lines.map((line) => JSON.parse(line) as { outputs?: number[] }).find((line) => line.outputs);
      expect(tick?.outputs).toHaveLength(2 + 2 * BATTERY_OUTPUTS.length);
      expect(lines[0]).toContain("battery 11 tempo");
      // For the archive: every note sent is logged too, with its address and values (the choir is in each tick's line).
      const sent = lines.map((line) => JSON.parse(line) as { address?: string; values?: number[] }).filter((line) => line.address);
      expect(new Set(sent.map((line) => line.address))).toEqual(
        new Set([
          "/standing-wave-machine/battery/state",
          "/standing-wave-machine/battery/health",
          "/standing-wave-machine/battery/movement",
          "/standing-wave-machine/spike",
        ]),
      );
    } finally {
      listener.socket.close();
    }
  });
});

describe("run-rapidlib movement and spike notes", () => {
  it("sends none when the battery model has no urge to play, though the batteries move and spike", async () => {
    const listener = await listen();
    try {
      const config = testConfig(listener.port);
      const recording = writeRecording();
      await trainFromPlan(writePlan(recording, 0), config, quiet);
      await (await startRapidLibRun({ mode: "replay", speed: 10, file: recording }, config, { ...quiet, sessionsDirectory: inDirectory("sessions") })).finished;
      await new Promise((resolve) => setTimeout(resolve, 100));
      expect(listener.received.get("/standing-wave-machine/battery/health")?.length).toBeGreaterThan(0);
      expect(listener.received.get("/standing-wave-machine/battery/movement")).toBeUndefined();
      expect(listener.received.get("/standing-wave-machine/spike")).toBeUndefined();
    } finally {
      listener.socket.close();
    }
  });
});

describe("run-rapidlib choir", () => {
  async function choirSent(choirGlideMs: number): Promise<number[][]> {
    const listener = await listen();
    try {
      const config = testConfig(listener.port);
      const recording = writeRecording();
      await trainFromPlan(writePlan(recording), config, quiet);
      const run = await startRapidLibRun(
        { mode: "replay", speed: 10, file: recording },
        { ...config, output: { ...config.output, choirGlideMs } },
        { ...quiet, sessionsDirectory: inDirectory("sessions") },
      );
      await run.finished;
      await new Promise((resolve) => setTimeout(resolve, 100));
      return listener.received.get("/standing-wave-machine/choir") ?? [];
    } finally {
      listener.socket.close();
    }
  }
  const movement = (choir: number[][]): number =>
    choir.slice(1).reduce((sum, values, tick) => sum + values.reduce((change, value, k) => change + Math.abs(value - (choir[tick]?.[k] ?? value)), 0), 0);

  it("glides the choir: with a glide it moves far less from one message to the next than without", async () => {
    const without = await choirSent(0);
    const gliding = await choirSent(10_000);
    expect(without.length).toBeGreaterThan(5);
    expect(gliding.length).toBeGreaterThan(5);
    expect(movement(without)).toBeGreaterThan(0);
    expect(movement(gliding)).toBeLessThan(movement(without) / 3);
  });
});

describe("run-rapidlib battery ids", () => {
  it("sends the batteries of a recording that does not name its channels as the configured ids, in channel order", async () => {
    const listener = await listen();
    try {
      const config = testConfig(listener.port);
      await trainFromPlan(writePlan(writeRecording()), config, quiet);
      const unnamed = writeRecording(false, false);
      await (await startRapidLibRun({ mode: "replay", speed: 10, file: unnamed }, config, { ...quiet, sessionsDirectory: inDirectory("sessions") })).finished;
      await new Promise((resolve) => setTimeout(resolve, 100));
      expect(new Set((listener.received.get("/standing-wave-machine/battery/health") ?? []).map(([battery]) => battery))).toEqual(new Set([11, 12]));
    } finally {
      listener.socket.close();
    }
  });
});

describe("run-rapidlib when something fails", () => {
  it("keeps sending every layer when the session log cannot be written, printing the error", async () => {
    const listener = await listen();
    try {
      const config = testConfig(listener.port);
      const recording = writeRecording();
      await trainFromPlan(writePlan(recording), config, quiet);
      const notADirectory = inDirectory("sessions-is-a-file");
      writeFileSync(notADirectory, "");
      const printed: string[] = [];
      const run = await startRapidLibRun({ mode: "replay", speed: 10, file: recording }, config, {
        print: (line) => printed.push(line),
        sessionsDirectory: notADirectory,
      });
      await run.finished;
      await new Promise((resolve) => setTimeout(resolve, 100));
      expect((listener.received.get("/standing-wave-machine/choir") ?? []).length).toBeGreaterThan(5);
      expect((listener.received.get("/standing-wave-machine/battery/health") ?? []).length).toBeGreaterThan(5);
      expect(printed.some((line) => line.startsWith("ERROR:"))).toBe(true);
    } finally {
      listener.socket.close();
    }
  });
});

describe("run-rapidlib with a broken battery", () => {
  async function batteriesSent(brokenBatteries: "fillIn" | "leaveOut"): Promise<{ sent: Set<number>; logged: number[] }> {
    const listener = await listen();
    try {
      const config = { ...testConfig(listener.port), brokenBatteries };
      await trainFromPlan(writePlan(writeRecording()), config, quiet);
      const recording = writeRecording(true); // the same file, now with battery 2 broken throughout
      const sessions = inDirectory("sessions");
      await (await startRapidLibRun({ mode: "replay", speed: 10, file: recording }, config, { ...quiet, sessionsDirectory: sessions })).finished;
      await new Promise((resolve) => setTimeout(resolve, 100));
      const [log] = readdirSync(sessions);
      const lastLine = readFileSync(join(sessions, log ?? ""), "utf8").trim().split("\n").at(-1) ?? "{}";
      return {
        sent: new Set((listener.received.get("/standing-wave-machine/battery/health") ?? []).map(([battery]) => battery ?? 0)),
        logged: (JSON.parse(lastLine) as { outputs: number[] }).outputs,
      };
    } finally {
      listener.socket.close();
    }
  }

  it("with fillIn, still sends the broken battery's outputs", async () => {
    expect((await batteriesSent("fillIn")).sent).toEqual(new Set([11, 12]));
  });

  it("with leaveOut, sends nothing for the broken battery and logs its outputs as -1", async () => {
    const { sent, logged } = await batteriesSent("leaveOut");
    expect(sent).toEqual(new Set([11]));
    expect(logged.slice(2 + BATTERY_OUTPUTS.length)).toEqual(BATTERY_OUTPUTS.map(() => -1)); // battery 12's, after the group's two and battery 11's
  });
});

describe("run-rapidlib live", () => {
  it("refuses to start, saying why, when the boards' port is already taken, rather than running silently", async () => {
    const config = testConfig();
    await trainFromPlan(writePlan(writeRecording()), config, quiet);
    const taken = createSocket("udp4");
    await new Promise<void>((resolve) => taken.bind(0, "127.0.0.1", resolve));
    try {
      const live = { ...config, liveInput: { ...config.liveInput, port: taken.address().port } };
      await expect(startRapidLibRun({ mode: "live", speed: 1, record: false }, live, quiet)).rejects.toThrow(/already in use/);
    } finally {
      taken.close();
    }
  });
});

describe("run-rapidlib live --record", () => {
  it("records what it hears to the same replayable CSV as npm run record, while sending the outputs", async () => {
    const listener = await listen();
    try {
      const config = testConfig(listener.port);
      await trainFromPlan(writePlan(writeRecording()), config, quiet);
      const file = inDirectory("live-run.csv");
      const run = await startRapidLibRun({ mode: "live", speed: 1, record: true }, config, {
        ...quiet,
        sessionsDirectory: inDirectory("sessions"),
        recordTo: file,
      });
      const client = new Client("127.0.0.1", run.liveInputPort ?? 0);
      const send = (address: string, value: number): Promise<void> =>
        new Promise((resolve) => client.send(new Message(address, value), () => resolve()));
      for (let i = 0; i < 6; i++) {
        await send("/sw/001a/mv", 550 + i);
        await send("/sw/001b/mv", 560);
        await new Promise((resolve) => setTimeout(resolve, 60));
      }
      await client.close();
      await run.stop();

      const frames = parseCsv(readFileSync(file, "utf8"));
      expect(frames.length).toBeGreaterThan(3);
      expect(frames.at(-1)?.channels).toEqual([555, 560]);
      expect(new Set((listener.received.get("/standing-wave-machine/battery/health") ?? []).map(([battery]) => battery))).toEqual(new Set([11, 12]));
    } finally {
      listener.socket.close();
    }
  });
});

describe("record", () => {
  it("saves the live boards' readings, activity and spikes to a CSV that replays", async () => {
    const config = testConfig();
    const file = inDirectory("live.csv");
    const recording = await startRecording(config.liveInput, config.readingIntervalMs, file, quiet);
    const client = new Client("127.0.0.1", recording.port);
    const send = (address: string, value: number): Promise<void> =>
      new Promise((resolve) => client.send(new Message(address, value), () => resolve()));
    for (let i = 0; i < 6; i++) {
      await send("/sw/001a/mv", 550 + i);
      await send("/sw/001b/mv", 560);
      await send("/sw/001a/act", 0.3);
      if (i === 2) await send("/sw/001b/spike", 1);
      await new Promise((resolve) => setTimeout(resolve, 60));
    }
    await client.close();
    const rows = await recording.stop();

    expect(rows).toBeGreaterThan(3);
    const frames = parseCsv(readFileSync(file, "utf8"));
    expect(frames).toHaveLength(rows);
    expect(frames.at(-1)?.channels).toEqual([555, 560]);
    expect(frames.at(-1)?.activity).toEqual([0.3, 0]);
    expect(frames.reduce((total, frame) => total + (frame.spikes?.[1] ?? 0), 0)).toBe(1);
  });
});
