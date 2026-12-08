// Writes mock battery recordings: the simulator sampled at a given interval (the
// configured reading interval when run directly), in the CSV format npm run
// record writes (voltages, board activity and spikes), for CsvReplay. Exports
// writeMockCsv and CHOIR_MOCKS (slow health situations for the choir: falling,
// rising, ...); run directly with --out <file> [--hours 2] [--seed 1]
// [--channels 4], or --choir <directory> for every choir mock. No engine or OSC imports.
import { closeSync, mkdirSync, openSync, writeSync } from "node:fs";
import { dirname, join } from "node:path";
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
  /** Where the batteries start, mV; default as recorded (~550). */
  levelMv?: number;
  /** Each battery's slow drift, mV an hour, repeating across batteries; default steady. */
  mvPerHour?: readonly number[];
};

/**
 * Slow health situations the recordings have not shown (yet), for hearing and
 * training the choir: where the batteries start and how fast each drifts.
 * Mock data, not configuration; rates are first guesses at "slow".
 */
export const CHOIR_MOCKS: readonly { name: string; description: string; levelMv: number; mvPerHour: readonly number[] }[] = [
  { name: "steady", description: "healthy and steady, as recorded so far", levelMv: 550, mvPerHour: [0] },
  { name: "falling", description: "healthy, all slowly losing health together (550 -> 370 mV in 6 h)", levelMv: 550, mvPerHour: [-30] },
  { name: "rising", description: "healthy, all slowly gaining together (550 -> 730 mV in 6 h)", levelMv: 550, mvPerHour: [30] },
  { name: "dying", description: "low and still falling, into the dying zone after ~4 h (300 -> 150 mV)", levelMv: 300, mvPerHour: [-25] },
  { name: "flooding", description: "dense and rising, drowned after ~5 h (850 -> 1030 mV)", levelMv: 850, mvPerHour: [30] },
  { name: "recovering", description: "near dying, slowly coming back to health (230 -> 410 mV)", levelMv: 230, mvPerHour: [30] },
  { name: "drifting-apart", description: "the average steady, but half rising and half falling (+30 / -30 mV an hour)", levelMv: 550, mvPerHour: [30, -30] },
];

/** Returns the number of rows written. Rows are written in batches, so long recordings stay cheap. */
export function writeMockCsv(path: string, options: MockCsvOptions): number {
  const simulator = new BatterySimulator({
    seed: options.seed,
    channels: options.channels,
    ...(options.levelMv === undefined ? {} : { levelMv: options.levelMv }),
    ...(options.mvPerHour === undefined ? {} : { mvPerHour: options.mvPerHour }),
  });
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

/** Every choir mock: 6 h, 4 batteries, a reading every 200 ms (the boards' own rate), as <directory>/choir-<name>.csv. */
function writeChoirMocks(directory: string): void {
  CHOIR_MOCKS.forEach(({ name, description, levelMv, mvPerHour }, index) => {
    const path = join(directory, `choir-${name}.csv`);
    writeMockCsv(path, { hours: 6, seed: index + 1, channels: 4, readingIntervalMs: 200, levelMv, mvPerHour });
    console.log(`wrote ${path}: ${description}`);
  });
}

async function main(): Promise<void> {
  const usage = "Usage: --out <file.csv> [--hours 2] [--seed 1] [--channels 4], or --choir <directory>";
  let values: { out?: string | undefined; hours?: string | undefined; seed?: string | undefined; channels?: string | undefined; choir?: string | undefined };
  try {
    ({ values } = parseArgs({
      options: { out: { type: "string" }, hours: { type: "string" }, seed: { type: "string" }, channels: { type: "string" }, choir: { type: "string" } },
      strict: true,
    }));
  } catch (error) {
    console.error(`${(error as Error).message}\n${usage}`);
    process.exit(2);
  }
  if (values.choir !== undefined) {
    writeChoirMocks(values.choir);
    return;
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
