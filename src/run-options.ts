// Command-line options shared by the run-*.ts entry scripts (--mode
// sim|replay|live, --speed, --file, --record): parseRunOptions checks them and
// createSignalSource turns them into a SignalSource. Engine-agnostic: no engine imports.
import { parseArgs } from "node:util";
import { CsvReplay, BatterySimulator, type SignalSource } from "./signal/index.js";
import { OscSource } from "./signal/osc-source.js";

export type RunOptions =
  | { mode: "sim"; speed: number }
  | { mode: "replay"; speed: number; file: string }
  | { mode: "live"; speed: 1; /** Also save what is heard, as npm run record does. */ record: boolean };

export const USAGE =
  "Usage: --mode sim [--speed <n>]  |  --mode replay --file <csv> [--speed <n>]  |  --mode live [--record]";

/** Throws an Error ending in USAGE when the arguments are wrong. */
export function parseRunOptions(argv: readonly string[]): RunOptions {
  let values: { mode?: string | undefined; speed?: string | undefined; file?: string | undefined; record?: boolean | undefined };
  try {
    ({ values } = parseArgs({
      args: [...argv],
      options: { mode: { type: "string" }, speed: { type: "string" }, file: { type: "string" }, record: { type: "boolean" } },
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

  if (values.record && values.mode !== "live") throw new Error(`--record is only used with --mode live\n${USAGE}`);
  switch (values.mode) {
    case "sim":
      if (values.file !== undefined) throw new Error(`--file is only used with --mode replay\n${USAGE}`);
      return { mode: "sim", speed };
    case "replay":
      if (values.file === undefined) throw new Error(`--mode replay needs --file <csv>\n${USAGE}`);
      return { mode: "replay", speed, file: values.file };
    case "live":
      if (values.file !== undefined) throw new Error(`--file is only used with --mode replay\n${USAGE}`);
      if (speed !== 1) throw new Error(`--speed cannot be used: live mode runs in real time\n${USAGE}`);
      return { mode: "live", speed: 1, record: values.record ?? false };
    default: {
      const given = values.mode === undefined ? "nothing" : `"${values.mode}"`;
      throw new Error(`--mode must be "sim", "replay" or "live", got ${given}\n${USAGE}`);
    }
  }
}

export type RunSource = {
  source: SignalSource;
  /** One line for the terminal, e.g. "simulator, 4 channels, speed 60× (1 s = 1 min of signal time)". */
  description: string;
  /** Called when a replay runs out of rows; never called for the simulator or live input. */
  onEnd(callback: () => void): void;
  /** Live input problems (port taken, unexpected message, silence); never called for the simulator or a replay. */
  onError(callback: (error: Error) => void): void;
  /** After the source is started: resolves once it can deliver frames; rejects if live input cannot listen (e.g. port taken). */
  ready(): Promise<void>;
  /** Live mode only: the boards' listener, e.g. to record what it hears. */
  boards?: OscSource;
  /** The board channel (lilygoBatteryId) behind each channel, when known: live, or a recording that names them. */
  channelNames?: readonly string[];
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

/**
 * @param readingIntervalMs the rate the measurements are set up for: the simulator reads at it, and a slower file is flagged.
 * @param liveInput where live readings arrive in live mode; the simulator makes one channel per entry.
 */
export function createSignalSource(
  options: RunOptions,
  readingIntervalMs: number,
  liveInput: {
    host: string;
    port: number;
    channels: readonly { lilygoBatteryId: string }[];
    ignore: readonly string[];
  },
): RunSource {
  if (options.mode === "live") {
    const channels = liveInput.channels.map((channel) => channel.lilygoBatteryId);
    const live = new OscSource({ ...liveInput, channels, readingIntervalMs });
    return {
      source: live,
      description: [
        `live over OSC on port ${liveInput.port}, ${channels.length} channel${channels.length === 1 ? "" : "s"} (${channels.join(", ")})`,
        describeInterval(readingIntervalMs),
        "real time",
      ].join(", "),
      onEnd: () => {},
      onError: (callback) => live.onError(callback),
      ready: () => live.listening(),
      boards: live,
      channelNames: channels,
    };
  }
  if (options.mode === "sim") {
    const simulator = new BatterySimulator({ speed: options.speed, readingIntervalMs, channels: liveInput.channels.length });
    return {
      source: simulator,
      description: [
        `simulator, ${simulator.config.channels} channels`,
        describeInterval(readingIntervalMs),
        describeSpeed(options.speed),
      ].join(", "),
      onEnd: () => {},
      onError: () => {},
      ready: async () => {},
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
    onError: () => {},
    ready: async () => {},
    ...(replay.channelNames && { channelNames: replay.channelNames }),
  };
}
