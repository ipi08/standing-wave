// Writes mock battery recordings: the simulator sampled at a given interval (the
// configured reading interval when run directly), in the CSV format npm run
// record writes (voltages, board activity and spikes), for CsvReplay. Exports
// writeMockCsv; run directly with --out <file> [--hours 2] [--seed 1]
// [--channels 4]. No engine or OSC imports.
import { closeSync, mkdirSync, openSync, writeSync } from "node:fs";
import { dirname } from "node:path";
import { parseArgs } from "node:util";
import { pathToFileURL } from "node:url";
import { loadConfig } from "./config.js";
import { HOUR, BatterySimulator, csvHeader, formatCsvRow } from "./signal/index.js";

export type MockCsvOptions = {
  hours: number;
  seed: number;
  channels: number;
  /** Signal time between rows. */
  readingIntervalMs: number;
};

/** Returns the number of rows written. Rows are written in batches, so long recordings stay cheap. */
export function writeMockCsv(path: string, options: MockCsvOptions): number {
  const simulator = new BatterySimulator({ seed: options.seed, channels: options.channels });
  const intervalMs = options.readingIntervalMs;
  const rows = Math.floor((options.hours * HOUR) / intervalMs);
  const channels = Array.from({ length: options.channels }, (_, k) => k);
  mkdirSync(dirname(path), { recursive: true });
  const file = openSync(path, "w");
  try {
    // The same columns npm run record writes, so a mock replays like a real recording.
    const extra = [...channels.map((k) => `act_ch${k + 1}`), ...channels.map((k) => `spike_ch${k + 1}`)];
    writeSync(file, `${csvHeader(options.channels, extra)}\n`);
    let batch: string[] = [];
    for (let row = 0; row < rows; row++) {
      const t = row * intervalMs;
      const activity = simulator.activityAt(t).map((value) => value.toFixed(6));
      const spikes = channels.map((k) => String(simulator.boardSpikesBetween(k, t - intervalMs, t)));
      batch.push(formatCsvRow({ t, channels: simulator.sampleAt(t) }, [...activity, ...spikes]));
      if (batch.length === 10_000 || row === rows - 1) {
        writeSync(file, `${batch.join("\n")}\n`);
        batch = [];
      }
    }
  } finally {
    closeSync(file);
  }
  return rows;
}

async function main(): Promise<void> {
  const usage = "Usage: --out <file.csv> [--hours 2] [--seed 1] [--channels 4]";
  let values: { out?: string | undefined; hours?: string | undefined; seed?: string | undefined; channels?: string | undefined };
  try {
    ({ values } = parseArgs({
      options: { out: { type: "string" }, hours: { type: "string" }, seed: { type: "string" }, channels: { type: "string" } },
      strict: true,
    }));
  } catch (error) {
    console.error(`${(error as Error).message}\n${usage}`);
    process.exit(2);
  }
  const hours = Number(values.hours ?? 2);
  const seed = Number(values.seed ?? 1);
  const channels = Number(values.channels ?? 4);
  if (values.out === undefined || !(hours > 0) || !Number.isInteger(seed)) {
    console.error(usage);
    process.exit(2);
  }
  const { readingIntervalMs } = await loadConfig();
  const rows = writeMockCsv(values.out, { hours, seed, channels, readingIntervalMs });
  console.log(
    `wrote ${values.out}: ${hours} h of mock battery signal, ${channels} channels, seed ${seed}, ` +
      `a row every ${readingIntervalMs} ms (${rows} rows)`,
  );
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) await main();
