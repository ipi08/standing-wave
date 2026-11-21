// Requirement tests for RapidLibEngine: learns the examples it is given,
// keeps outputs 0-1, and round-trips its examples through a file into a fresh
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

const examples: [number[], number[]][] = [
  [[0, 0, 0.2], [0, 1]],
  [[0, 1, 0.4], [1, 0.5]],
  [[1, 0, 0.6], [1, 0.2]],
  [[1, 1, 0.8], [0, 0.9]],
];
const trained = (): RapidLibEngine => {
  const engine = engineFor();
  for (const [input, output] of examples) engine.addExample(input, output);
  engine.train();
  return engine;
};

describe("RapidLibEngine", () => {
  let directory: string | undefined;
  const file = (): string => join((directory ??= mkdtempSync(join(tmpdir(), "standing-wave-machine-rapidlib-"))), "examples.json");
  afterEach(() => {
    if (directory !== undefined) rmSync(directory, { recursive: true, force: true });
    directory = undefined;
  });

  it("reproduces the outputs of the examples it was trained on", () => {
    const engine = trained();
    for (const [input, output] of examples) {
      engine.run(input).forEach((value, index) => expect(value).toBeCloseTo(output[index] ?? NaN, 2));
    }
    expect(engine.exampleCount).toBe(4);
  });

  it("keeps every output between 0 and 1, even between and beyond the examples", () => {
    const engine = trained();
    for (const input of [[0.5, 0.5, 0.5], [3, -2, 10], [-5, -5, -5]]) {
      for (const value of engine.run(input)) expect(value).toBeGreaterThanOrEqual(0), expect(value).toBeLessThanOrEqual(1);
    }
  });

  it("gives the same predictions after saving its examples and loading them into a fresh engine", () => {
    const before = trained();
    before.saveExamples(file());
    const after = engineFor();
    after.loadExamples(file());
    for (const input of [...examples.map(([input]) => input), [0.3, 0.7, 0.1]]) {
      after.run(input).forEach((value, index) => expect(value).toBeCloseTo(before.run(input)[index] ?? NaN, 6));
    }
  });

  it("saves the examples and what the inputs were, never the model", () => {
    trained().saveExamples(file());
    const saved = JSON.parse(readFileSync(file(), "utf8")) as Record<string, unknown>;
    expect(Object.keys(saved).sort()).toEqual(["examples", "inputs", "outputCount"]);
    expect(saved.inputs).toEqual(INPUTS);
  });

  it("refuses examples made for different inputs, so a changed measurement list is never silently mis-mapped", () => {
    trained().saveExamples(file());
    expect(() => engineFor([{ type: "spread" }, { type: "crossings" }, { type: "change" }]).loadExamples(file())).toThrow(
      /made for different inputs.*npm run train/s,
    );
  });

  it.each([
    ["not JSON", "{", /not valid JSON/],
    ["no examples list", JSON.stringify({ inputs: INPUTS, outputCount: 2 }), /examples must be a list/],
    [
      "an example of the wrong length",
      JSON.stringify({ inputs: INPUTS, outputCount: 2, examples: [{ input: [0, 0], output: [0, 1] }] }),
      /examples\[0\]\.input needs 3 numbers, got 2/,
    ],
    [
      "a non-number",
      JSON.stringify({ inputs: INPUTS, outputCount: 2, examples: [{ input: [0, 0, "x"], output: [0, 1] }] }),
      /examples\[0\]\.input needs 3 numbers/,
    ],
    ["another output count", JSON.stringify({ inputs: INPUTS, outputCount: 6, examples: [] }), /made for 6 outputs, not 2/],
  ])("refuses a file with %s", (_, text, error) => {
    writeFileSync(file(), text);
    expect(() => engineFor().loadExamples(file())).toThrow(error);
  });

  it("refuses to run before training, to train with no examples, and examples of the wrong length", () => {
    expect(() => engineFor().run([0, 0, 0])).toThrow(/not trained/);
    expect(() => engineFor().train()).toThrow(/no examples/);
    expect(() => engineFor().addExample([0, 0], [0, 1])).toThrow(/input needs 3 numbers, got 2/);
    expect(() => engineFor().addExample([0, 0, 0], [0])).toThrow(/output needs 2 numbers, got 1/);
  });

  it("forgets its examples and its training when cleared", () => {
    const engine = trained();
    engine.clear();
    expect(engine.exampleCount).toBe(0);
    expect(() => engine.run([0, 0, 0])).toThrow(/not trained/);
  });
});
