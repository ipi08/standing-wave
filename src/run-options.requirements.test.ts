// Tests for the run scripts' command-line options: valid sim and replay
// options, loud errors (with usage) for anything wrong, and the signal source
// each mode creates.
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { createSignalSource, parseRunOptions } from "./run-options.js";
import { CsvReplay, BatterySimulator } from "./signal/index.js";
import { OscSource } from "./signal/osc-source.js";

/** The rate the measurements are set up for in these tests. */
const READING_INTERVAL_MS = 50;
/** Where live readings would arrive; port 0 lets the OS pick a free one. */
const LIVE_INPUT = { host: "127.0.0.1", port: 0, channels: [{ lilygoBatteryId: "/sw/001", oscId: 1 }, { lilygoBatteryId: "/sw/002a", oscId: 21 }], ignore: ["scene"] };

describe("parseRunOptions", () => {
  it("reads sim mode, with speed defaulting to 1", () => {
    expect(parseRunOptions(["--mode", "sim"])).toEqual({ mode: "sim", speed: 1 });
    expect(parseRunOptions(["--mode", "sim", "--speed", "60"])).toEqual({ mode: "sim", speed: 60 });
  });

  it("reads replay mode with a file", () => {
    expect(parseRunOptions(["--mode", "replay", "--file", "moss.csv", "--speed", "3600"])).toEqual({
      mode: "replay",
      speed: 3600,
      file: "moss.csv",
    });
  });

  it("reads live mode, which runs in real time, optionally recording what it hears", () => {
    expect(parseRunOptions(["--mode", "live"])).toEqual({ mode: "live", speed: 1, record: false });
    expect(parseRunOptions(["--mode", "live", "--record"])).toEqual({ mode: "live", speed: 1, record: true });
  });

  it.each([
    ["no mode", [], /--mode must be "sim", "replay" or "live", got nothing/],
    ["an unknown mode", ["--mode", "fast"], /got "fast"/],
    ["a speed in live mode", ["--mode", "live", "--speed", "60"], /live mode runs in real time/],
    ["a file in live mode", ["--mode", "live", "--file", "x.csv"], /only used with --mode replay/],
    ["recording outside live mode", ["--mode", "sim", "--record"], /--record is only used with --mode live/],
    ["replay without a file", ["--mode", "replay"], /needs --file/],
    ["a file in sim mode", ["--mode", "sim", "--file", "x.csv"], /only used with --mode replay/],
    ["a zero speed", ["--mode", "sim", "--speed", "0"], /--speed must be a positive number/],
    ["a non-numeric speed", ["--mode", "sim", "--speed", "fast"], /--speed must be a positive number/],
    ["an unknown flag", ["--mode", "sim", "--loud"], /--loud/],
  ])("refuses %s, showing usage", (_, argv, error) => {
    expect(() => parseRunOptions(argv)).toThrow(error);
    expect(() => parseRunOptions(argv)).toThrow(/Usage:/);
  });
});

describe("createSignalSource", () => {
  let directory: string | undefined;
  afterEach(() => {
    if (directory !== undefined) rmSync(directory, { recursive: true, force: true });
    directory = undefined;
  });

  it("creates a simulator at the requested speed, one channel per configured battery", () => {
    const { source, description } = createSignalSource({ mode: "sim", speed: 60 }, READING_INTERVAL_MS, LIVE_INPUT);
    expect(source).toBeInstanceOf(BatterySimulator);
    expect((source as BatterySimulator).config.speed).toBe(60);
    expect(description).toBe(
      `simulator, 2 channels, a reading every ${READING_INTERVAL_MS} ms, speed 60× (1 s = 1 min of signal time)`,
    );
    expect((source as BatterySimulator).config.readingIntervalMs).toBe(READING_INTERVAL_MS);
    expect((source as BatterySimulator).config.channels).toBe(LIVE_INPUT.channels.length);
  });

  it("creates a CSV replay of the given file", () => {
    directory = mkdtempSync(join(tmpdir(), "standing-wave-machine-run-options-"));
    const file = join(directory, "moss.csv");
    writeFileSync(file, "t_ms,ch1,ch2\n0,0.1,0.2\n1000,0.3,0.4\n");
    const { source, description } = createSignalSource({ mode: "replay", speed: 3600, file }, READING_INTERVAL_MS, LIVE_INPUT);
    expect(source).toBeInstanceOf(CsvReplay);
    expect(description).toBe(
      `replaying ${file}, 2 channels, a reading every 1000 ms (slower than the ` +
        `${READING_INTERVAL_MS} ms the measurements are set up for), speed 3600× (1 s = 1 h of signal time)`,
    );
  });

  it("does not flag a file recorded at the configured rate", () => {
    directory = mkdtempSync(join(tmpdir(), "standing-wave-machine-run-options-"));
    const file = join(directory, "moss.csv");
    writeFileSync(file, `t_ms,ch1\n0,0.1\n${READING_INTERVAL_MS},0.2\n${2 * READING_INTERVAL_MS},0.3\n`);
    const { description } = createSignalSource({ mode: "replay", speed: 1, file }, READING_INTERVAL_MS, LIVE_INPUT);
    expect(description).not.toContain("slower than");
  });

  it("creates a live source listening for the configured channels' OSC messages", () => {
    const { source, description } = createSignalSource({ mode: "live", speed: 1, record: false }, READING_INTERVAL_MS, LIVE_INPUT);
    expect(source).toBeInstanceOf(OscSource);
    expect(description).toBe(
      `live over OSC on port 0, 2 channels (/sw/001, /sw/002a), a reading every ${READING_INTERVAL_MS} ms, real time`,
    );
  });
});
