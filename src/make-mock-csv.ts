// Writes mock moss recordings: the simulator sampled at a given interval (the
// configured reading interval when run directly), starting at a quiet moment, to a `t_ms,ch1..chN` CSV
// for CsvReplay. Exports writeMockCsv and quietStartMs; run directly with --out
// <file> [--hours 24] [--seed 1] [--channels 4]. No engine or OSC imports.
import { closeSync, mkdirSync, openSync, writeSync } from "node:fs";
import { dirname } from "node:path";
import { parseArgs } from "node:util";
import { pathToFileURL } from "node:url";
import { loadConfig } from "./config.js";
import { HOUR, MINUTE, MossSimulator, csvHeader, formatCsvRow } from "./signal/index.js";

export type MockCsvOptions = {
  hours: number;
  seed: number;
  channels: number;
  /** Signal time between rows. */
  readingIntervalMs: number;
};

/**
 * First minute at which no channel is partway through a large depolarisation.
 * A recording that starts mid-event gives the event tracker a wrong baseline
 * (and so false events) until it recovers, so mock recordings start here.
 */
export function quietStartMs(seed: number, channels: number): number {
  const onlyEvents = new MossSimulator({
    seed,
    channels,
    noiseMv: 0,
    drift: false,
    layers: { fastSpikes: false, mediumOscillation: false, spikeTrains: false, slowWaves: false },
  });
  for (let t = 0; ; t += MINUTE) {
    if (onlyEvents.sampleAt(t).every((mv) => mv === 0)) return t;
  }
}

/** Returns the number of rows written. Rows are written in batches, so long recordings stay cheap. */
export function writeMockCsv(path: string, options: MockCsvOptions): number {
  const simulator = new MossSimulator({ seed: options.seed, channels: options.channels });
  const startMs = quietStartMs(options.seed, options.channels);
  // At 1000 ms (the paper's rate) fast spikes (~150 ms wide) mostly fall
  // between rows and the file carries only the minutes-to-days timescales; at
  // the default 50 ms each spike spans several rows.
  const intervalMs = options.readingIntervalMs;
  const rows = Math.floor((options.hours * HOUR) / intervalMs);
  mkdirSync(dirname(path), { recursive: true });
  const file = openSync(path, "w");
  try {
    writeSync(file, `${csvHeader(options.channels)}\n`);
    let batch: string[] = [];
    for (let row = 0; row < rows; row++) {
      const t = startMs + row * intervalMs;
      batch.push(formatCsvRow({ t, channels: simulator.sampleAt(t) }));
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
  const usage = "Usage: --out <file.csv> [--hours 24] [--seed 1] [--channels 4]";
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
  const hours = Number(values.hours ?? 24);
  const seed = Number(values.seed ?? 1);
  const channels = Number(values.channels ?? 4);
  if (values.out === undefined || !(hours > 0) || !Number.isInteger(seed)) {
    console.error(usage);
    process.exit(2);
  }
  const { readingIntervalMs } = await loadConfig();
  const rows = writeMockCsv(values.out, { hours, seed, channels, readingIntervalMs });
  console.log(
    `wrote ${values.out}: ${hours} h of mock moss signal, ${channels} channels, seed ${seed}, ` +
      `a row every ${readingIntervalMs} ms (${rows} rows)`,
  );
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) await main();
