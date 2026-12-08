// RapidLibEngine: learns, in-process, to map inputs to outputs from lessons,
// with RapidLib's regression (a small neural network per output); outputs are
// clamped to 0-1. Saves and loads the LESSONS (plus a description of what the
// inputs were, compared on load), never the model, and retrains on load;
// fits checks a file against the engine without training.
// Is handed its counts and that description; no config, OSC or audio imports.
import { readFileSync, writeFileSync } from "node:fs";
import rapidlib from "rapidlib";

type Lesson = { input: number[]; output: number[] };
type RapidLibRegression = { train(lessons: Lesson[]): boolean; run(input: number[]): number[]; reset(): void };
const { Regression } = rapidlib as unknown as { Regression: new () => RapidLibRegression };

export type RapidLibEngineOptions = {
  inputCount: number;
  outputCount: number;
  /**
   * What the inputs are (e.g. the measurement list), saved with the lessons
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
  private lessons: Lesson[] = [];
  private model: RapidLibRegression | undefined;

  constructor(private readonly options: RapidLibEngineOptions) {}

  get lessonCount(): number {
    return this.lessons.length;
  }

  /** Whether it has learnt anything yet (trained, or loaded lessons). */
  get trained(): boolean {
    return this.model !== undefined;
  }

  addLesson(input: readonly number[], output: readonly number[]): void {
    checkNumbers("input", input, this.options.inputCount);
    checkNumbers("output", output, this.options.outputCount);
    this.lessons.push({ input: [...input], output: [...output] });
  }

  train(): void {
    if (this.lessons.length === 0) throw new Error("RapidLib has no lessons to train on");
    const model = new Regression();
    if (!model.train(this.lessons)) throw new Error(`RapidLib could not train on ${this.lessons.length} lessons`);
    this.model = model;
  }

  /** The outputs for these inputs, each 0-1. */
  run(input: readonly number[]): number[] {
    if (this.model === undefined) throw new Error("RapidLib is not trained: add lessons and train, or load lessons");
    checkNumbers("input", input, this.options.inputCount);
    return clamp(this.model.run([...input]));
  }

  saveLessons(path: string): void {
    const saved = { inputs: this.options.inputs, outputCount: this.options.outputCount, lessons: this.lessons };
    writeFileSync(path, `${JSON.stringify(saved, null, 2)}\n`);
  }

  /** Replaces the lessons with the file's and retrains. Throws, saying why, if the file does not fit. */
  loadLessons(path: string): void {
    this.lessons = this.readLessons(path);
    this.train();
  }

  /** Why the file's lessons do not fit this engine, or undefined if they do; does not train. */
  fits(path: string): string | undefined {
    try {
      this.readLessons(path);
      return undefined;
    } catch (error) {
      return (error as Error).message;
    }
  }

  /** The file's lessons, checked against this engine's inputs and outputs. Throws, saying why, if they do not fit. */
  private readLessons(path: string): Lesson[] {
    let saved: { inputs?: unknown; outputCount?: unknown; lessons?: unknown };
    try {
      saved = JSON.parse(readFileSync(path, "utf8")) as typeof saved;
    } catch (error) {
      if (error instanceof SyntaxError) throw new Error(`${path} is not valid JSON: ${error.message}`);
      throw error;
    }
    if (JSON.stringify(saved.inputs) !== JSON.stringify(this.options.inputs)) {
      throw new Error(
        `${path} was made for different inputs than the ones configured now ` +
          "(the measurement list changed?). Make the lessons again with npm run train.",
      );
    }
    if (saved.outputCount !== this.options.outputCount) {
      throw new Error(`${path} was made for ${String(saved.outputCount)} outputs, not ${this.options.outputCount}`);
    }
    if (!Array.isArray(saved.lessons)) throw new Error(`${path}: lessons must be a list`);
    const loaded = saved.lessons.map((lesson: { input?: unknown; output?: unknown }, index) => {
      checkNumbers(`${path}: lessons[${index}].input`, lesson?.input, this.options.inputCount);
      checkNumbers(`${path}: lessons[${index}].output`, lesson?.output, this.options.outputCount);
      return { input: lesson.input, output: lesson.output };
    });
    return loaded;
  }

  clear(): void {
    this.lessons = [];
    this.model = undefined;
  }
}
