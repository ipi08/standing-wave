// Records the live board to a CSV that CsvReplay plays back: `t_ms,ch1,act,spike`
// (mV; the board's latest activity; spikes since the previous reading), one
// row per reading, each also printed. Run with [--out <file>]; default
// data/recordings/<start time>.csv. Listens only: no learning engine, no sound.
import { closeSync, mkdirSync, openSync, writeSync } from "node:fs";
import { dirname } from "node:path";
import { parseArgs } from "node:util";
import { loadConfig } from "./config.js";
import { csvHeader, formatCsvRow } from "./signal/index.js";
import { OscSource } from "./signal/osc-source.js";

const { values } = parseArgs({ options: { out: { type: "string" } }, strict: true });
const config = await loadConfig();
const path = values.out ?? `data/recordings/${new Date().toISOString().replaceAll(":", "-")}.csv`;
mkdirSync(dirname(path), { recursive: true });
const file = openSync(path, "w");
writeSync(file, `${csvHeader(1, ["act", "spike"])}\n`);

const board = new OscSource(config.board);
let spikesSinceLastReading = 0;
let rows = 0;
board.onError((error) => console.error(`ERROR: ${error.message}`));
board.onSpike(() => {
  spikesSinceLastReading++;
  console.log("  spike");
});
board.onFrame((frame) => {
  const activity = board.latestActivity;
  writeSync(file, `${formatCsvRow(frame, [activity?.toFixed(6) ?? "", String(spikesSinceLastReading)])}\n`);
  rows++;
  const [mv = NaN] = frame.channels;
  const shownActivity = activity === undefined ? "-" : activity.toFixed(3);
  console.log(`${(frame.t / 1000).toFixed(1)} s  ${mv.toFixed(3)} mV  act ${shownActivity}  spikes ${spikesSinceLastReading}`);
  spikesSinceLastReading = 0;
});

try {
  await board.listening();
} catch {
  process.exit(1); // the error is already printed
}
console.log(`listening for ${config.board.addressPrefix}/mv, /act, /spike on ${config.board.host}:${config.board.port}`);
console.log(`recording to ${path}. Ctrl-C to stop.`);

function shutdown(): void {
  board.stop();
  closeSync(file);
  console.log(`saved ${rows} readings to ${path}`);
  process.exit(0);
}
process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
