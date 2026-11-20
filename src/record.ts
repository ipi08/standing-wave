// Records the live boards to a CSV that CsvReplay plays back: a comment naming
// each channel's address, then `t_ms,ch1..chN` (mV) with `act_chK` (latest
// activity) and `spike_chK` (spikes since the previous row) for each channel,
// and `stand_ins`: channels not sending (never heard, or silent for 5 s),
// whose values are filled in as liveInput.quietChannels says.
// One row per reading interval; a summary line printed each second. Run with
// [--out <file>]; default data/recordings/<start time>.csv. No engine, no sound.
import { closeSync, mkdirSync, openSync, writeSync } from "node:fs";
import { dirname } from "node:path";
import { parseArgs } from "node:util";
import { loadConfig } from "./config.js";
import { csvHeader, formatCsvRow } from "./signal/index.js";
import { OscSource } from "./signal/osc-source.js";

const { values } = parseArgs({ options: { out: { type: "string" } }, strict: true });
const config = await loadConfig();
const { channels } = config.liveInput;
const path = values.out ?? `data/recordings/${new Date().toISOString().replaceAll(":", "-")}.csv`;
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

const boards = new OscSource({ ...config.liveInput, readingIntervalMs: config.readingIntervalMs });
const spikesThisSecond = channels.map(() => 0);
let latestMv: number[] | undefined;
let rows = 0;
let lastT = 0;
boards.onError((error) => console.error(`ERROR: ${error.message}`));
boards.onSpike((channel) => {
  spikesThisSecond[channel] = (spikesThisSecond[channel] ?? 0) + 1;
});
boards.onFrame((frame) => {
  // Activity not yet known is left empty, so it is not mistaken for a real 0.
  const activity = boards.latestActivity.map((value) => value?.toFixed(6) ?? "");
  const spikes = (frame.spikes ?? []).map(String);
  const standIns = boards.standIns.map((channel) => channelNames[channel]).join(" ");
  writeSync(file, `${formatCsvRow(frame, [...activity, ...spikes, standIns])}\n`);
  latestMv = frame.channels;
  lastT = frame.t;
  rows++;
});

// Once a second: each channel's latest mV, activity and spikes in that second.
const status = setInterval(() => {
  if (latestMv === undefined) {
    console.log("waiting for the first readings...");
    return;
  }
  const standIns = boards.standIns;
  const perChannel = channels.map((address, index) => {
    if (standIns.includes(index)) return `${address} quiet`;
    const activity = boards.latestActivity[index];
    const spikes = spikesThisSecond[index] ? ` spike×${spikesThisSecond[index]}` : "";
    return `${address} ${latestMv?.[index]?.toFixed(2)} mV act ${activity === undefined ? "-" : activity.toFixed(2)}${spikes}`;
  });
  console.log(`${(lastT / 1000).toFixed(1)} s  ${perChannel.join("  |  ")}`);
  spikesThisSecond.fill(0);
}, 1_000);

try {
  await boards.listening();
} catch {
  process.exit(1); // the error is already printed
}
console.log(`listening on ${config.liveInput.host}:${config.liveInput.port} for ${channels.length} channels: ${channels.join(", ")}`);
console.log(`recording a row every ${config.readingIntervalMs} ms to ${path}. Ctrl-C to stop.`);

function shutdown(): void {
  clearInterval(status);
  boards.stop();
  closeSync(file);
  console.log(`saved ${rows} rows to ${path}`);
  process.exit(0);
}
process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
