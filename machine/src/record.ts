// Records the live boards to a CSV that CsvReplay plays back: a comment naming
// each channel's address, then `t_ms,ch1..chN` (mV) with `act_chK` (latest
// activity) and `spike_chK` (spikes since the previous row) for each channel,
// and `stand_ins`: channels not sending (never heard, or silent for 5 s),
// filled in with the working channels' average. One row per reading
// interval. recordFrames writes from a running OscSource (also used by
// run-rapidlib --record); startRecording listens, writes and prints a line a
// second; from the command line ([--out <file>]) it loads the config.
import { closeSync, mkdirSync, openSync, writeSync } from "node:fs";
import { dirname } from "node:path";
import { pathToFileURL } from "node:url";
import { parseArgs } from "node:util";
import { loadConfig } from "./config.js";
import { csvHeader, formatCsvRow } from "./signal/index.js";
import { OscSource, type OscSourceOptions } from "./signal/osc-source.js";

export type Recording = {
  /** The port listened on; differs from the configured one only when 0 was configured. */
  port: number;
  /** Stops listening and closes the file; resolves to the number of rows saved. */
  stop(): Promise<number>;
};

/** data/recordings/<now>.csv (colons, not allowed in file names everywhere, become dashes). */
export const defaultRecordingPath = (): string => `data/recordings/${new Date().toISOString().replaceAll(":", "-")}.csv`;

/** Writes every Frame `boards` emits to `path`, from now on. */
export function recordFrames(
  boards: OscSource,
  channels: readonly string[],
  path: string,
): { readonly rows: number; close(): void } {
  mkdirSync(dirname(path), { recursive: true });
  const file = openSync(path, "w");
  const channelNames = channels.map((_, index) => `ch${index + 1}`);
  writeSync(file, `# ${channels.map((address, index) => `${channelNames[index]}=${address}`).join(" ")}\n`);
  const extraColumns = [
    ...channelNames.map((name) => `act_${name}`),
    ...channelNames.map((name) => `spike_${name}`),
    "stand_ins",
  ];
  writeSync(file, `${csvHeader(channels.length, extraColumns)}\n`);
  let rows = 0;
  let open = true;
  boards.onFrame((frame) => {
    if (!open) return;
    // Activity not yet known is left empty, so it is not mistaken for a real 0.
    const activity = boards.latestActivity.map((value) => value?.toFixed(6) ?? "");
    const spikes = (frame.spikes ?? []).map(String);
    const standIns = boards.standIns.map((channel) => channelNames[channel]).join(" ");
    writeSync(file, `${formatCsvRow(frame, [...activity, ...spikes, standIns])}\n`);
    rows++;
  });
  return {
    get rows() {
      return rows;
    },
    close() {
      if (!open) return;
      open = false;
      closeSync(file);
    },
  };
}

/** Starts listening and writing; rejects if the port cannot be used (the error is also printed). */
export async function startRecording(
  liveInput: Omit<OscSourceOptions, "readingIntervalMs" | "channels"> & { channels: readonly { lilygoBatteryId: string }[] },
  readingIntervalMs: number,
  path: string,
  { print }: { print: (line: string) => void },
): Promise<Recording> {
  const channels = liveInput.channels.map((channel) => channel.lilygoBatteryId);
  const boards = new OscSource({ ...liveInput, channels, readingIntervalMs });
  const recorder = recordFrames(boards, channels, path);
  const spikesThisSecond = channels.map(() => 0);
  let latestMv: number[] | undefined;
  let lastT = 0;
  boards.onError((error) => print(`ERROR: ${error.message}`));
  boards.onSpike((channel) => {
    spikesThisSecond[channel] = (spikesThisSecond[channel] ?? 0) + 1;
  });
  boards.onFrame((frame) => {
    latestMv = frame.channels;
    lastT = frame.t;
  });

  // Once a second: each channel's latest mV, activity and spikes in that second.
  const status = setInterval(() => {
    if (latestMv === undefined) {
      print("waiting for the first readings...");
      return;
    }
    const standIns = boards.standIns;
    const perChannel = channels.map((address, index) => {
      if (standIns.includes(index)) return `${address} quiet`;
      const activity = boards.latestActivity[index];
      const spikes = spikesThisSecond[index] ? ` spike×${spikesThisSecond[index]}` : "";
      return `${address} ${latestMv?.[index]?.toFixed(2)} mV act ${activity === undefined ? "-" : activity.toFixed(2)}${spikes}`;
    });
    print(`${(lastT / 1000).toFixed(1)} s  ${perChannel.join("  |  ")}`);
    spikesThisSecond.fill(0);
  }, 1_000);

  const stop = async (): Promise<number> => {
    clearInterval(status);
    boards.stop();
    recorder.close();
    return recorder.rows;
  };
  try {
    await boards.listening();
  } catch (error) {
    await stop();
    throw error;
  }
  print(`listening on ${liveInput.host}:${boards.port} for ${channels.length} channels: ${channels.join(", ")}`);
  print(`recording a row every ${readingIntervalMs} ms to ${path}. Ctrl-C to stop.`);
  return { port: boards.port, stop };
}

async function main(): Promise<void> {
  const { values } = parseArgs({ options: { out: { type: "string" } }, strict: true });
  const config = await loadConfig();
  const path = values.out ?? defaultRecordingPath();
  let recording: Recording;
  try {
    recording = await startRecording(config.liveInput, config.readingIntervalMs, path, { print: (line) => console.log(line) });
  } catch {
    process.exit(1); // the error is already printed
  }
  const shutdown = async (): Promise<void> => {
    console.log(`saved ${await recording.stop()} rows to ${path}`);
    process.exit(0);
  };
  process.on("SIGINT", () => void shutdown());
  process.on("SIGTERM", () => void shutdown());
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) await main();
