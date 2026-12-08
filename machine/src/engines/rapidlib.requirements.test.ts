// Requirement tests for RapidLibEngine: learns the lessons it is given,
// keeps outputs 0-1, and round-trips its lessons through a file into a fresh
// engine with the same predictions. A file made for other inputs, or one that
// is malformed, is refused with a message saying why.
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { RapidLibEngine } from "./rapidlib.js";

/** What the inputs are; the engine only compares it, never reads it. */
const INPUTS = [{ type: "spread" }, { type: "change" }, { type: "crossings" }];
const engineFor = (inputs: unknown = INPUTS): RapidLibEngine =>
  new RapidLibEngine({ inputCount: 3, outputCount: 2, inputs });

const lessons: [number[], number[]][] = [
  [[0, 0, 0.2], [0, 1]],
  [[0, 1, 0.4], [1, 0.5]],
  [[1, 0, 0.6], [1, 0.2]],
  [[1, 1, 0.8], [0, 0.9]],
];
const trained = (): RapidLibEngine => {
  const engine = engineFor();
  for (const [input, output] of lessons) engine.addLesson(input, output);
  engine.train();
  return engine;
};

describe("RapidLibEngine", () => {
  let directory: string | undefined;
  const file = (): string => join((directory ??= mkdtempSync(join(tmpdir(), "standing-wave-machine-rapidlib-"))), "lessons.json");
  afterEach(() => {
    if (directory !== undefined) rmSync(directory, { recursive: true, force: true });
    directory = undefined;
  });

  it("reproduces the outputs of the lessons it was trained on", () => {
    const engine = trained();
    for (const [input, output] of lessons) {
      engine.run(input).forEach((value, index) => expect(value).toBeCloseTo(output[index] ?? NaN, 2));
    }
    expect(engine.lessonCount).toBe(4);
  });

  it("keeps every output between 0 and 1, even between and beyond the lessons", () => {
    const engine = trained();
    for (const input of [[0.5, 0.5, 0.5], [3, -2, 10], [-5, -5, -5]]) {
      for (const value of engine.run(input)) expect(value).toBeGreaterThanOrEqual(0), expect(value).toBeLessThanOrEqual(1);
    }
  });

  it("gives the same predictions after saving its lessons and loading them into a fresh engine", () => {
    const before = trained();
    before.saveLessons(file());
    const after = engineFor();
    after.loadLessons(file());
    for (const input of [...lessons.map(([input]) => input), [0.3, 0.7, 0.1]]) {
      after.run(input).forEach((value, index) => expect(value).toBeCloseTo(before.run(input)[index] ?? NaN, 6));
    }
  });

  it("saves the lessons and what the inputs were, never the model", () => {
    trained().saveLessons(file());
    const saved = JSON.parse(readFileSync(file(), "utf8")) as Record<string, unknown>;
    expect(Object.keys(saved).sort()).toEqual(["inputs", "lessons", "outputCount"]);
    expect(saved.inputs).toEqual(INPUTS);
  });

  it("refuses lessons made for different inputs, so a changed measurement list is never silently mis-mapped", () => {
    trained().saveLessons(file());
    expect(() => engineFor([{ type: "spread" }, { type: "crossings" }, { type: "change" }]).loadLessons(file())).toThrow(
      /made for different inputs.*npm run train/s,
    );
  });

  it.each([
    ["not JSON", "{", /not valid JSON/],
    ["no lessons list", JSON.stringify({ inputs: INPUTS, outputCount: 2 }), /lessons must be a list/],
    [
      "a lesson of the wrong length",
      JSON.stringify({ inputs: INPUTS, outputCount: 2, lessons: [{ input: [0, 0], output: [0, 1] }] }),
      /lessons\[0\]\.input needs 3 numbers, got 2/,
    ],
    [
      "a non-number",
      JSON.stringify({ inputs: INPUTS, outputCount: 2, lessons: [{ input: [0, 0, "x"], output: [0, 1] }] }),
      /lessons\[0\]\.input needs 3 numbers/,
    ],
    ["another output count", JSON.stringify({ inputs: INPUTS, outputCount: 6, lessons: [] }), /made for 6 outputs, not 2/],
  ])("refuses a file with %s", (_, text, error) => {
    writeFileSync(file(), text);
    expect(() => engineFor().loadLessons(file())).toThrow(error);
  });

  it("refuses to run before training, to train with no lessons, and lessons of the wrong length", () => {
    expect(() => engineFor().run([0, 0, 0])).toThrow(/not trained/);
    expect(() => engineFor().train()).toThrow(/no lessons/);
    expect(() => engineFor().addLesson([0, 0], [0, 1])).toThrow(/input needs 3 numbers, got 2/);
    expect(() => engineFor().addLesson([0, 0, 0], [0])).toThrow(/output needs 2 numbers, got 1/);
  });

  it("forgets its lessons and its training when cleared", () => {
    const engine = trained();
    engine.clear();
    expect(engine.lessonCount).toBe(0);
    expect(() => engine.run([0, 0, 0])).toThrow(/not trained/);
  });
});
