// Tests for the session log's shape: file name from the start time, one JSON
// line per frame with exactly timestamp, simulatedTimeMs, measurements and
// outputs, appended in order, and loud refusal of wrong-shaped entries. Writes
// only into a temporary directory.
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, sep } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { N_MEASUREMENTS, N_OUTPUTS } from "./test-support/fixed-constants.js";
import { DEFAULT_SESSIONS_DIRECTORY, SessionLogger, formatLogLine, sessionFileName } from "./logger.js";

const startedAt = new Date("2026-10-20T09:15:02.123Z");
/** One value per measurement in the fixed test constants. */
const measurements = Array.from({ length: N_MEASUREMENTS }, (_, index) => (index + 1) / 10);
const outputs = [1, 0, 0.5, 0.5, 0.25, 0.75];

let directory: string;
beforeEach(() => {
  directory = mkdtempSync(join(tmpdir(), "moss-logger-"));
});
afterEach(() => {
  rmSync(directory, { recursive: true, force: true });
});

/** A clock that ticks forward 50 ms each time it is read. */
function steppingClock(): () => Date {
  let reads = 0;
  return () => new Date(startedAt.getTime() + 50 * reads++);
}

const readLines = (path: string): unknown[] =>
  readFileSync(path, "utf8")
    .split("\n")
    .filter((line) => line !== "")
    .map((line) => JSON.parse(line) as unknown);

describe("file naming", () => {
  it("names the file after the session start time, without colons", () => {
    expect(sessionFileName(startedAt)).toBe("2026-10-20T09-15-02.123Z.jsonl");
  });

  it("defaults to data/sessions at the project root", () => {
    expect(DEFAULT_SESSIONS_DIRECTORY.endsWith(`${sep}data${sep}sessions${sep}`)).toBe(true);
  });
});

describe("SessionLogger", () => {
  it("writes one line per frame with exactly the four fields", () => {
    const logger = new SessionLogger({ directory, startedAt, now: steppingClock() });
    logger.log(0, measurements, outputs);
    logger.log(3_000, measurements, outputs);
    logger.close();

    expect(logger.path).toBe(join(directory, "2026-10-20T09-15-02.123Z.jsonl"));
    const lines = readLines(logger.path);
    expect(lines).toEqual([
      { timestamp: "2026-10-20T09:15:02.123Z", simulatedTimeMs: 0, measurements, outputs },
      { timestamp: "2026-10-20T09:15:02.173Z", simulatedTimeMs: 3_000, measurements, outputs },
    ]);
    for (const line of lines) {
      expect(Object.keys(line as object)).toEqual(["timestamp", "simulatedTimeMs", "measurements", "outputs"]);
    }
  });

  it.each([
    ["too few measurements", [0.1, 0.2], outputs, new RegExp(`measurements needs ${N_MEASUREMENTS} values, got 2`)],
    ["too many outputs", measurements, [...outputs, 0], new RegExp(`outputs needs ${N_OUTPUTS} values, got ${N_OUTPUTS + 1}`)],
    ["a NaN measurement", measurements.map((value, index) => (index === 0 ? NaN : value)), outputs, /measurements contains a non-finite value/],
  ])("refuses %s and writes nothing", (_, badMeasurements, badOutputs, error) => {
    const logger = new SessionLogger({ directory, startedAt });
    expect(() => logger.log(0, badMeasurements, badOutputs)).toThrow(error);
    logger.close();
    expect(readLines(logger.path)).toEqual([]);
  });

  it("refuses to log after closing", () => {
    const logger = new SessionLogger({ directory, startedAt });
    logger.close();
    expect(() => logger.log(0, measurements, outputs)).toThrow(/already closed/);
  });
});

describe("formatLogLine", () => {
  it("produces a single line ending in a newline", () => {
    const line = formatLogLine({ timestamp: startedAt.toISOString(), simulatedTimeMs: 1, measurements, outputs });
    expect(line.endsWith("\n")).toBe(true);
    expect(line.slice(0, -1)).not.toContain("\n");
  });
});
