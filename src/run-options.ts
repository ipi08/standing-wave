// Command-line options shared by the run-*.ts entry scripts (--mode sim|replay,
// --speed, --file): parseRunOptions checks them and createSignalSource turns
// them into a SignalSource. Engine-agnostic: no engine or OSC imports.
import { parseArgs } from "node:util";
import { CsvReplay, MossSimulator, type SignalSource } from "./signal/index.js";

export type RunOptions =
  | { mode: "sim"; speed: number }
  | { mode: "replay"; speed: number; file: string };

export const USAGE = "Usage: --mode sim [--speed <n>]  |  --mode replay --file <csv> [--speed <n>]";

/** Throws an Error ending in USAGE when the arguments are wrong. */
export function parseRunOptions(argv: readonly string[]): RunOptions {
  let values: { mode?: string | undefined; speed?: string | undefined; file?: string | undefined };
  try {
    ({ values } = parseArgs({
      args: [...argv],
      options: { mode: { type: "string" }, speed: { type: "string" }, file: { type: "string" } },
      strict: true,
      allowPositionals: false,
    }));
  } catch (error) {
    throw new Error(`${(error as Error).message}\n${USAGE}`);
  }

  const speed = values.speed === undefined ? 1 : Number(values.speed);
  if (!Number.isFinite(speed) || speed <= 0) {
    throw new Error(`--speed must be a positive number, got "${values.speed}"\n${USAGE}`);
  }

  switch (values.mode) {
    case "sim":
      if (values.file !== undefined) throw new Error(`--file is only used with --mode replay\n${USAGE}`);
      return { mode: "sim", speed };
    case "replay":
      if (values.file === undefined) throw new Error(`--mode replay needs --file <csv>\n${USAGE}`);
      return { mode: "replay", speed, file: values.file };
    default: {
      const given = values.mode === undefined ? "nothing" : `"${values.mode}"`;
      throw new Error(`--mode must be "sim" or "replay", got ${given}\n${USAGE}`);
    }
  }
}

export type RunSource = {
  source: SignalSource;
  /** One line for the terminal, e.g. "simulator, 4 channels, speed 60× (1 s = 1 min of signal time)". */
  description: string;
  /** Called when a replay runs out of rows; never called for the simulator. */
  onEnd(callback: () => void): void;
};

function describeSpeed(speed: number): string {
  if (speed === 1) return "speed 1× (real time)";
  // At speed n, one second on the clock is n seconds of signal time.
  const unit =
    speed >= 3600
      ? `${+(speed / 3600).toFixed(2)} h`
      : speed >= 60
        ? `${+(speed / 60).toFixed(2)} min`
        : `${+speed.toFixed(2)} s`;
  return `speed ${speed}× (1 s = ${unit} of signal time)`;
}

const describeInterval = (ms: number): string => `a reading every ${+ms.toFixed(1)} ms`;

/** @param readingIntervalMs the rate the measurements are set up for: the simulator reads at it, and a slower file is flagged. */
export function createSignalSource(options: RunOptions, readingIntervalMs: number): RunSource {
  if (options.mode === "sim") {
    const simulator = new MossSimulator({ speed: options.speed, readingIntervalMs });
    return {
      source: simulator,
      description: [
        `simulator, ${simulator.config.channels} channels`,
        describeInterval(readingIntervalMs),
        describeSpeed(options.speed),
      ].join(", "),
      onEnd: () => {},
    };
  }
  const replay = CsvReplay.fromFile(options.file, { speed: options.speed });
  // A file's rate is fixed when it was recorded; flag it if it is slower than
  // the settings expect, because measurements of fast changes then have nothing to measure.
  const slowerThanSettings =
    replay.readingIntervalMs > readingIntervalMs * 1.5
      ? ` (slower than the ${readingIntervalMs} ms the measurements are set up for)`
      : "";
  return {
    source: replay,
    description: [
      `replaying ${options.file}, ${replay.channelCount} channels`,
      `${describeInterval(replay.readingIntervalMs)}${slowerThanSettings}`,
      describeSpeed(options.speed),
    ].join(", "),
    onEnd: (callback) => replay.onEnd(callback),
  };
}
