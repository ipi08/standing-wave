// SessionLogger: writes data/sessions/<session start time>.jsonl, one file per
// run: a first line naming every measurement and output, then one JSON line
// per frame (wall-clock timestamp, simulated time, measurements, outputs) and,
// for the archive, one per message sent (timestamp, simulated time, address,
// values). Also exports the pure formatLogLine and sessionFileName. Is handed
// the names; no config, engine or OSC imports.
import { closeSync, mkdirSync, openSync, writeSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

/** Resolved from this file rather than the working directory, so it is the same however a script is started. */
export const DEFAULT_SESSIONS_DIRECTORY = fileURLToPath(new URL("../data/sessions/", import.meta.url));

export type LogEntry = {
  /** Wall-clock time the frame was logged, ISO 8601. */
  timestamp: string;
  /** The frame's simulated time (Frame.t), so a log lines up with the signal it came from. */
  simulatedTimeMs: number;
  measurements: number[];
  outputs: number[];
};

/** e.g. 2026-10-20T09:15:02.123Z → "2026-10-20T09-15-02.123Z.jsonl" (colons are not allowed in file names everywhere). */
export function sessionFileName(startedAt: Date): string {
  return `${startedAt.toISOString().replaceAll(":", "-")}.jsonl`;
}

function checkVector(name: string, values: readonly number[], expectedLength: number): void {
  if (values.length !== expectedLength) {
    throw new Error(`Log entry ${name} needs ${expectedLength} values, got ${values.length}`);
  }
  if (!values.every(Number.isFinite)) {
    throw new Error(`Log entry ${name} contains a non-finite value: [${values.join(", ")}]`);
  }
}

/** One JSON Lines line, newline included. Throws on wrong-length or non-finite vectors. */
export function formatLogLine(entry: LogEntry, counts: { measurementCount: number; outputCount: number }): string {
  checkVector("measurements", entry.measurements, counts.measurementCount);
  checkVector("outputs", entry.outputs, counts.outputCount);
  if (!Number.isFinite(entry.simulatedTimeMs)) {
    throw new Error(`Log entry simulatedTimeMs is not finite: ${entry.simulatedTimeMs}`);
  }
  const { timestamp, simulatedTimeMs, measurements, outputs } = entry;
  return `${JSON.stringify({ timestamp, simulatedTimeMs, measurements, outputs })}\n`;
}

export type SessionLoggerOptions = {
  /** What each measurement and output in a line is, in order; every line carries exactly this many. */
  measurementNames: readonly string[];
  outputNames: readonly string[];
  directory?: string;
  /** Names the file; defaults to now. */
  startedAt?: Date;
  /** Clock for each entry's timestamp; replaceable in tests. */
  now?: () => Date;
};

/**
 * Writes each line straight to disk as it is logged, so a crash or power cut
 * loses at most the frame in progress. At 10–20 frames a second that is cheap.
 */
export class SessionLogger {
  readonly path: string;
  private readonly now: () => Date;
  private readonly counts: { measurementCount: number; outputCount: number };
  private fileHandle: number | undefined;

  constructor(options: SessionLoggerOptions) {
    this.counts = { measurementCount: options.measurementNames.length, outputCount: options.outputNames.length };
    const directory = options.directory ?? DEFAULT_SESSIONS_DIRECTORY;
    this.now = options.now ?? (() => new Date());
    mkdirSync(directory, { recursive: true });
    this.path = join(directory, sessionFileName(options.startedAt ?? this.now()));
    this.fileHandle = openSync(this.path, "a");
    // So a log explains itself: the values in each line below are otherwise unlabelled.
    const names = { measurements: options.measurementNames, outputs: options.outputNames };
    writeSync(this.fileHandle, `${JSON.stringify({ names })}\n`);
  }

  log(simulatedTimeMs: number, measurements: readonly number[], outputs: readonly number[]): void {
    if (this.fileHandle === undefined) throw new Error(`SessionLogger for ${this.path} is already closed`);
    const line = formatLogLine({
      timestamp: this.now().toISOString(),
      simulatedTimeMs,
      measurements: [...measurements],
      outputs: [...outputs],
    }, this.counts);
    writeSync(this.fileHandle, line);
  }

  /** One message as sent: its address and values. */
  logMessage(simulatedTimeMs: number, address: string, values: readonly number[]): void {
    if (this.fileHandle === undefined) throw new Error(`SessionLogger for ${this.path} is already closed`);
    const line = { timestamp: this.now().toISOString(), simulatedTimeMs, address, values: [...values] };
    writeSync(this.fileHandle, `${JSON.stringify(line)}\n`);
  }

  close(): void {
    if (this.fileHandle === undefined) return;
    closeSync(this.fileHandle);
    this.fileHandle = undefined;
  }
}
