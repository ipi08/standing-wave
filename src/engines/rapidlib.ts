// RapidLibEngine: learns, in-process, to map inputs to outputs from examples,
// with RapidLib's regression (a small neural network per output); outputs are
// clamped to 0-1. Saves and loads the EXAMPLES (plus a description of what the
// inputs were, compared on load), never the model, and retrains on load;
// fits checks a file against the engine without training.
// Is handed its counts and that description; no config, OSC or audio imports.
import { readFileSync, writeFileSync } from "node:fs";
import rapidlib from "rapidlib";

type Example = { input: number[]; output: number[] };
type RapidLibRegression = { train(examples: Example[]): boolean; run(input: number[]): number[]; reset(): void };
const { Regression } = rapidlib as unknown as { Regression: new () => RapidLibRegression };

export type RapidLibEngineOptions = {
  inputCount: number;
  outputCount: number;
  /**
   * What the inputs are (e.g. the measurement list), saved with the examples
   * and compared on load. The engine never reads it.
   */
  inputs: unknown;
};

const clamp = (outputs: readonly number[]): number[] => outputs.map((value) => Math.min(1, Math.max(0, value)));

function checkNumbers(name: string, values: unknown, length: number): asserts values is number[] {
  const ok =
    Array.isArray(values) &&
    values.length === length &&
    values.every((value) => typeof value === "number" && Number.isFinite(value));
  if (!ok) {
    const got = Array.isArray(values) ? `${values.length}: ${JSON.stringify(values)}` : JSON.stringify(values);
    throw new Error(`${name} needs ${length} numbers, got ${got}`);
  }
}

export class RapidLibEngine {
  private examples: Example[] = [];
  private model: RapidLibRegression | undefined;

  constructor(private readonly options: RapidLibEngineOptions) {}

  get exampleCount(): number {
    return this.examples.length;
  }

  addExample(input: readonly number[], output: readonly number[]): void {
    checkNumbers("input", input, this.options.inputCount);
    checkNumbers("output", output, this.options.outputCount);
    this.examples.push({ input: [...input], output: [...output] });
  }

  train(): void {
    if (this.examples.length === 0) throw new Error("RapidLib has no examples to train on");
    const model = new Regression();
    if (!model.train(this.examples)) throw new Error(`RapidLib could not train on ${this.examples.length} examples`);
    this.model = model;
  }

  /** The outputs for these inputs, each 0-1. */
  run(input: readonly number[]): number[] {
    if (this.model === undefined) throw new Error("RapidLib is not trained: add examples and train, or load examples");
    checkNumbers("input", input, this.options.inputCount);
    return clamp(this.model.run([...input]));
  }

  saveExamples(path: string): void {
    const saved = { inputs: this.options.inputs, outputCount: this.options.outputCount, examples: this.examples };
    writeFileSync(path, `${JSON.stringify(saved, null, 2)}\n`);
  }

  /** Replaces the examples with the file's and retrains. Throws, saying why, if the file does not fit. */
  loadExamples(path: string): void {
    this.examples = this.readExamples(path);
    this.train();
  }

  /** Why the file's examples do not fit this engine, or undefined if they do; does not train. */
  fits(path: string): string | undefined {
    try {
      this.readExamples(path);
      return undefined;
    } catch (error) {
      return (error as Error).message;
    }
  }

  /** The file's examples, checked against this engine's inputs and outputs. Throws, saying why, if they do not fit. */
  private readExamples(path: string): Example[] {
    let saved: { inputs?: unknown; outputCount?: unknown; examples?: unknown };
    try {
      saved = JSON.parse(readFileSync(path, "utf8")) as typeof saved;
    } catch (error) {
      if (error instanceof SyntaxError) throw new Error(`${path} is not valid JSON: ${error.message}`);
      throw error;
    }
    if (JSON.stringify(saved.inputs) !== JSON.stringify(this.options.inputs)) {
      throw new Error(
        `${path} was made for different inputs than the ones configured now ` +
          "(the measurement list changed?). Make the examples again with npm run train.",
      );
    }
    if (saved.outputCount !== this.options.outputCount) {
      throw new Error(`${path} was made for ${String(saved.outputCount)} outputs, not ${this.options.outputCount}`);
    }
    if (!Array.isArray(saved.examples)) throw new Error(`${path}: examples must be a list`);
    const loaded = saved.examples.map((example: { input?: unknown; output?: unknown }, index) => {
      checkNumbers(`${path}: examples[${index}].input`, example?.input, this.options.inputCount);
      checkNumbers(`${path}: examples[${index}].output`, example?.output, this.options.outputCount);
      return { input: example.input, output: example.output };
    });
    return loaded;
  }

  clear(): void {
    this.examples = [];
    this.model = undefined;
  }
}
