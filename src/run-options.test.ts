// Tests for the run scripts' command-line options: valid sim and replay
// options, loud errors (with usage) for anything wrong, and the signal source
// each mode creates.
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { createSignalSource, parseRunOptions } from "./run-options.js";
import { CsvReplay, MossSimulator } from "./signal/index.js";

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

  it.each([
    ["no mode", [], /--mode must be "sim" or "replay", got nothing/],
    ["an unknown mode", ["--mode", "live"], /got "live"/],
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

  it("creates a simulator at the requested speed", () => {
    const { source, description } = createSignalSource({ mode: "sim", speed: 60 });
    expect(source).toBeInstanceOf(MossSimulator);
    expect((source as MossSimulator).config.speed).toBe(60);
    expect(description).toBe("simulator, 4 channels, speed 60× (1 s = 1 min of moss time)");
  });

  it("creates a CSV replay of the given file", () => {
    directory = mkdtempSync(join(tmpdir(), "moss-run-options-"));
    const file = join(directory, "moss.csv");
    writeFileSync(file, "t_ms,ch1,ch2\n0,0.1,0.2\n1000,0.3,0.4\n");
    const { source, description } = createSignalSource({ mode: "replay", speed: 3600, file });
    expect(source).toBeInstanceOf(CsvReplay);
    expect(description).toBe(`replaying ${file}, 2 channels, speed 3600× (1 s = 1 h of moss time)`);
  });
});
