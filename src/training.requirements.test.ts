// Requirement tests for turning a training file into examples: the file's
// shape is checked with errors naming the field, times read as h:mm:ss, m:ss
// or seconds, each stretch of a recording gives examples at the chosen rate
// paired with its outputs, and stretches before the measurements have settled
// are flagged.
import { describe, expect, it } from "vitest";
import { MINUTE, SECOND, type Frame } from "./signal/index.js";
import type { Measurement } from "./measurements/index.js";
import { collectExamples, longestMemoryMs, parseTime, readTrainingPlan } from "./training.js";

/** Fluctuation over 2 s: settles in seconds, so known answers are easy. */
const SPREAD: Measurement = { type: "spread", everyMs: 0, memoryMs: 2 * SECOND };

/** 60 s of two channels at 100 ms: still for 30 s, then swinging by ±1 mV. */
const frames: Frame[] = Array.from({ length: 600 }, (_, i) => {
  const swing = i >= 300 ? (i % 2 === 0 ? 1 : -1) : 0;
  return { t: 5_000 + i * 100, channels: [550 + swing, 560 + swing] };
});

const plan = (overrides: object = {}): unknown => ({
  examplesPerSecond: 2,
  recordings: [
    {
      file: "data/recordings/a.csv",
      examples: [
        { from: "0:10", to: "0:20", outputs: [0, 0.1] },
        { from: "0:40", to: "0:50", outputs: [1, 0.9] },
      ],
    },
  ],
  ...overrides,
});

describe("parseTime", () => {
  it.each([
    ["1:02:03", 3_723_000],
    ["2:30", 150_000],
    ["45", 45_000],
    [12.5, 12_500],
  ])("reads %s", (text, ms) => expect(parseTime(text, "from")).toBe(ms));

  it("names the field it could not read", () => {
    expect(() => parseTime("soon", "recordings[0].examples[1].from")).toThrow(
      /recordings\[0\]\.examples\[1\]\.from: "soon" is not a time/,
    );
  });
});

describe("readTrainingPlan", () => {
  it("reads a valid plan", () => {
    expect(readTrainingPlan(plan(), 2)).toEqual({
      examplesPerSecond: 2,
      recordings: [
        {
          file: "data/recordings/a.csv",
          stretches: [
            { fromMs: 10_000, toMs: 20_000, outputs: [0, 0.1] },
            { fromMs: 40_000, toMs: 50_000, outputs: [1, 0.9] },
          ],
        },
      ],
    });
  });

  it.each([
    ["no recordings", { recordings: [] }, /recordings must be a non-empty list/],
    ["a recording without a file", { recordings: [{ examples: [] }] }, /recordings\[0\]\.file must be a path/],
    [
      "outputs of the wrong length",
      { recordings: [{ file: "a.csv", examples: [{ from: 0, to: 1, outputs: [0.5] }] }] },
      /recordings\[0\]\.examples\[0\]\.outputs needs 2 numbers 0-1/,
    ],
    [
      "an output outside 0-1",
      { recordings: [{ file: "a.csv", examples: [{ from: 0, to: 1, outputs: [0.5, 2] }] }] },
      /outputs needs 2 numbers 0-1/,
    ],
    [
      "a stretch that ends before it starts",
      { recordings: [{ file: "a.csv", examples: [{ from: "0:20", to: "0:10", outputs: [0, 0] }] }] },
      /recordings\[0\]\.examples\[0\]: to must be after from/,
    ],
    ["a zero example rate", { examplesPerSecond: 0 }, /examplesPerSecond must be a positive number/],
  ])("refuses %s", (_, overrides, error) => {
    expect(() => readTrainingPlan(plan(overrides), 2)).toThrow(error);
  });
});

describe("collectExamples", () => {
  const { recordings, examplesPerSecond } = readTrainingPlan(plan(), 2);
  const stretches = recordings[0]?.stretches ?? [];

  it("gives examples at the chosen rate through each stretch, timed from the start of the recording", () => {
    const { byStretch } = collectExamples(frames, [SPREAD], stretches, examplesPerSecond);
    expect(byStretch.map((examples) => examples.length)).toEqual([20, 20]); // 10 s each, 2 per second
    expect(byStretch[0]?.every((example) => example.output.join() === "0,0.1")).toBe(true);
    expect(byStretch[1]?.every((example) => example.output.join() === "1,0.9")).toBe(true);
  });

  it("pairs each example with the measurements at that moment", () => {
    const { byStretch } = collectExamples(frames, [SPREAD], stretches, examplesPerSecond);
    const still = byStretch[0]?.[0]?.input[0] ?? NaN;
    const swinging = byStretch[1]?.[0]?.input[0] ?? NaN;
    expect(still).toBeCloseTo(0, 6);
    expect(swinging).toBeCloseTo(1, 1);
  });

  it("flags stretches that start before the measurements have looked back far enough to settle", () => {
    const slow: Measurement = { type: "spread", everyMs: 0, memoryMs: 15 * SECOND };
    const { unsettled } = collectExamples(frames, [slow], stretches, examplesPerSecond);
    expect(unsettled).toEqual([0]); // the first stretch starts at 10 s, before 15 s
    expect(longestMemoryMs([slow, SPREAD])).toBe(15 * SECOND);
    expect(longestMemoryMs([{ ...SPREAD, scale: { overMs: 12 * MINUTE, minimumRange: 1 } }])).toBe(12 * MINUTE);
  });

  it("refuses a stretch that is not in the recording", () => {
    const late = [{ fromMs: 50_000, toMs: 70_000, outputs: [0, 0] }];
    expect(() => collectExamples(frames, [SPREAD], late, examplesPerSecond)).toThrow(
      /stretch 1 \(0:50-1:10\) runs past the end of the recording \(0:59\.9\)/,
    );
  });
});
