// Tests for the mock CSV writer: one row per reading, the header and row
// format CsvReplay reads back exactly (with the board's activity and spikes),
// and the same seed giving the same file. Writes only into a temporary directory.
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { writeMockCsv } from "./make-mock-csv.js";
import { BatterySimulator, csvHeader, formatCsvRow, parseCsv } from "./signal/index.js";

let directory: string;
beforeEach(() => {
  directory = mkdtempSync(join(tmpdir(), "standing-wave-machine-mock-csv-"));
});
afterEach(() => {
  rmSync(directory, { recursive: true, force: true });
});

describe("csvHeader and formatCsvRow", () => {
  it("write the t_ms,ch1..chN format", () => {
    expect(csvHeader(3)).toBe("t_ms,ch1,ch2,ch3");
    expect(formatCsvRow({ t: 2000, channels: [0.1, -30.5, 1 / 3] })).toBe("2000,0.100000,-30.500000,0.333333");
  });
});

describe("writeMockCsv", () => {
  it("writes one row per reading of simulator output that parses back, with the board's activity and spikes", () => {
    const path = join(directory, "nested", "mock.csv");
    const rows = writeMockCsv(path, { hours: 0.1, seed: 3, channels: 2, readingIntervalMs: 1_000 });
    expect(rows).toBe(360);
    const frames = parseCsv(readFileSync(path, "utf8"));
    expect(frames).toHaveLength(360);
    expect(frames.map((frame) => frame.t).slice(0, 3)).toEqual([0, 1000, 2000]);
    const simulator = new BatterySimulator({ seed: 3, channels: 2 });
    frames.forEach((frame) => {
      frame.channels.forEach((mv, channel) => expect(mv).toBeCloseTo(simulator.sampleAt(frame.t)[channel] ?? NaN, 5));
      expect(frame.activity?.[0]).toBeCloseTo(simulator.activityAt(frame.t)[0] ?? NaN, 5);
    });
    const spikes = frames.reduce((total, frame) => total + (frame.spikes?.[0] ?? 0), 0);
    expect(spikes).toBe(simulator.boardSpikesBetween(0, -1_000, 359_000));
    expect(spikes).toBeGreaterThan(0);
  });

  it("gives the same file for the same seed and a different one for another seed", () => {
    const write = (name: string, seed: number): string => {
      const path = join(directory, name);
      writeMockCsv(path, { hours: 0.01, seed, channels: 4, readingIntervalMs: 50 });
      return readFileSync(path, "utf8");
    };
    expect(write("a.csv", 1)).toBe(write("b.csv", 1));
    expect(write("c.csv", 2)).not.toBe(write("a.csv", 1));
  });
});
