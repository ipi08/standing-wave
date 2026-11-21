// Requirement tests for turning a training plan into examples for the two
// models: the plan's shape is checked with errors naming the field, times read
// as h:mm:ss, m:ss or seconds, each stretch of a recording gives group and/or
// channel examples at the chosen rate, and stretches before the measurements
// have settled are flagged.
import { describe, expect, it } from "vitest";
import { ChannelMeasurer, channelInputs, groupInputs, type Measurement, type SpikeSettings } from "./measurements/index.js";
import { MINUTE, SECOND, type Frame } from "./signal/index.js";
import { collectExamples, longestMemoryMs, parseTime, readTrainingPlan } from "./training.js";

/** Fluctuation over 2 s: settles in seconds, so known answers are easy. */
const SPREAD: Measurement = { type: "spread", everyMs: 0, memoryMs: 2 * SECOND };
const SPIKES: SpikeSettings = {
  thresholdMemoryMs: 5 * SECOND,
  deviations: 3,
  fullStrengthDeviations: 8,
  confirmWithinMs: SECOND,
  unconfirmedConfidence: 0.5,
  fadeMs: 5 * SECOND,
};
const NAMED: Measurement = { ...SPREAD, name: "stirred up now" };
const COUNTS = {
  outputCount: 2,
  channelOutputs: [
    { name: "tempo", neutral: 0.5 },
    { name: "motion", neutral: 0.2 },
  ],
  channelInputs: channelInputs([NAMED]),
  groupInputs: groupInputs([NAMED]),
};

/** 60 s of two channels at 100 ms: both still for 30 s, then channel 2 swings by ±1 mV. */
const frames: Frame[] = Array.from({ length: 600 }, (_, i) => {
  const swing = i >= 300 ? (i % 2 === 0 ? 1 : -1) : 0;
  return { t: 5_000 + i * 100, channels: [550, 560 + swing] };
});
const measure = (): ((frame: Frame) => ReturnType<ChannelMeasurer["measure"]>) => {
  const measurer = new ChannelMeasurer([SPREAD], SPIKES);
  return (frame) => measurer.measure(frame);
};

const plan = (overrides: object = {}): unknown => ({
  examplesPerSecond: 2,
  recordings: [
    {
      file: "data/recordings/a.csv",
      examples: [
        { from: "0:10", to: "0:20", outputs: [0, 0.1] },
        { from: "0:40", to: "0:50", outputs: [1, 0.9], channel: "ch2", channelOutputs: [0.8, 0.1] },
      ],
    },
  ],
  ...overrides,
});
const oneExample = (example: object): object => ({ recordings: [{ file: "a.csv", examples: [example] }] });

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
  it("reads a valid plan, with channels counted from 0", () => {
    expect(readTrainingPlan(plan(), COUNTS)).toEqual({
      examplesPerSecond: 2,
      situations: [],
      recordings: [
        {
          file: "data/recordings/a.csv",
          stretches: [
            { fromMs: 10_000, toMs: 20_000, outputs: [0, 0.1] },
            { fromMs: 40_000, toMs: 50_000, outputs: [1, 0.9], channel: 1, channelOutputs: [0.8, 0.1] },
          ],
        },
      ],
    });
  });

  it("accepts a stretch with only channel outputs", () => {
    const read = readTrainingPlan(oneExample({ from: 0, to: 1, channel: "ch1", channelOutputs: [0.5, 0.5] }), COUNTS);
    expect(read.recordings[0]?.stretches[0]).toEqual({ fromMs: 0, toMs: 1_000, channel: 0, channelOutputs: [0.5, 0.5] });
  });

  it.each([
    ["recordings that are not a list", { recordings: "a.csv" }, /recordings must be a list/],
    ["a recording without a file", { recordings: [{ examples: [] }] }, /recordings\[0\]\.file must be a path/],
    [
      "group outputs of the wrong length",
      oneExample({ from: 0, to: 1, outputs: [0.5] }),
      /recordings\[0\]\.examples\[0\]\.outputs needs 2 numbers 0-1/,
    ],
    ["an output outside 0-1", oneExample({ from: 0, to: 1, outputs: [0.5, 2] }), /outputs needs 2 numbers 0-1/],
    [
      "channel outputs without a channel",
      oneExample({ from: 0, to: 1, channelOutputs: [0.5] }),
      /examples\[0\]\.channel must name a channel like "ch3"/,
    ],
    [
      "a channel without channel outputs",
      oneExample({ from: 0, to: 1, channel: "ch1" }),
      /examples\[0\]\.channelOutputs needs 2 numbers 0-1/,
    ],
    ["no outputs at all", oneExample({ from: 0, to: 1 }), /examples\[0\] needs outputs, channelOutputs, or both/],
    [
      "a stretch that ends before it starts",
      oneExample({ from: "0:20", to: "0:10", outputs: [0, 0] }),
      /recordings\[0\]\.examples\[0\]: to must be after from/,
    ],
    ["a zero example rate", { examplesPerSecond: 0 }, /examplesPerSecond must be a positive number/],
  ])("refuses %s", (_, overrides, error) => {
    expect(() => readTrainingPlan(plan(overrides), COUNTS)).toThrow(error);
  });
});

describe("situations", () => {
  const situation = (fields: object): unknown => ({ recordings: [], situations: [{ situation: "a test", ...fields }] });

  it("turns a described battery situation into examples: named inputs set, the rest neutral", () => {
    const read = readTrainingPlan(
      situation({ battery: { "spike strength": 0.8, "stirred up now vs others": -0.5 }, channelOutputs: [0.9, 0.1] }),
      COUNTS,
    );
    expect(read.situations).toEqual([
      {
        description: "a test",
        channel: { input: [0, -0.5, 0, 0.8, 0], output: [0.9, 0.1] },
        weight: 10,
      },
    ]);
  });

  it("takes a battery's outputs by name too, the ones not named at rest", () => {
    const [read] = readTrainingPlan(situation({ battery: {}, channelOutputs: { motion: 0.9 } }), COUNTS).situations;
    expect(read?.channel?.output).toEqual([0.5, 0.9]);
  });

  it("turns a described group situation into examples, and can describe both at once", () => {
    const [read] = readTrainingPlan(
      situation({ group: { "stirred up now average": 0.7 }, outputs: [0.2, 0.4], battery: {}, channelOutputs: [0.1, 0.1], weight: 3 }),
      COUNTS,
    ).situations;
    expect(read?.group).toEqual({ input: [0.7, 0, 0, 0], output: [0.2, 0.4] });
    expect(read?.channel).toEqual({ input: [0, 0, 0, 0, 0], output: [0.1, 0.1] });
    expect(read?.weight).toBe(3);
  });

  it.each([
    [
      "an input name that does not exist, listing the ones that do",
      { battery: { "stired up": 0.5 }, channelOutputs: [0.5, 0.5] },
      /situations\[0\]\.battery: no input called "stired up"; the battery inputs are: stirred up now, stirred up now vs others, board activity, spike strength, spike confidence/,
    ],
    ["an input outside -1..1", { battery: { "spike strength": 2 }, channelOutputs: [0.5, 0.5] }, /situations\[0\]\.battery\["spike strength"\] must be a number from -1 to 1/],
    ["battery inputs without channelOutputs", { battery: {} }, /situations\[0\]\.channelOutputs needs 2 numbers 0-1/],
    [
      "an output name that does not exist, listing the ones that do",
      { battery: {}, channelOutputs: { moton: 0.5 } },
      /situations\[0\]\.channelOutputs: no output called "moton"; the outputs are: tempo, motion/,
    ],
    ["a named output outside 0-1", { battery: {}, channelOutputs: { tempo: 2 } }, /situations\[0\]\.channelOutputs\["tempo"\] must be 0-1/],
    ["group outputs without group inputs", { outputs: [0, 0] }, /situations\[0\]\.group must list inputs by name/],
    ["nothing to learn", {}, /situations\[0\] needs battery and channelOutputs, group and outputs, or both/],
    ["a zero weight", { battery: {}, channelOutputs: [0, 0], weight: 0 }, /situations\[0\]\.weight must be a whole number above 0/],
  ])("refuses %s", (_, fields, error) => {
    expect(() => readTrainingPlan(situation(fields), COUNTS)).toThrow(error);
  });

  it("needs recordings or situations", () => {
    expect(() => readTrainingPlan({ recordings: [], situations: [] }, COUNTS)).toThrow(/needs recordings, situations, or both/);
  });
});

describe("collectExamples", () => {
  const { recordings, examplesPerSecond } = readTrainingPlan(plan(), COUNTS);
  const stretches = recordings[0]?.stretches ?? [];
  const collect = (settleMs = 0) => collectExamples(frames, measure(), stretches, examplesPerSecond, settleMs);

  it("gives group examples at the chosen rate through each stretch, timed from the start of the recording", () => {
    const { byStretch } = collect();
    expect(byStretch.map(({ group }) => group.length)).toEqual([20, 20]); // 10 s each, 2 per second
    expect(byStretch[0]?.group.every((example) => example.output.join() === "0,0.1")).toBe(true);
    expect(byStretch[1]?.group.every((example) => example.output.join() === "1,0.9")).toBe(true);
  });

  it("gives channel examples only where the stretch names a channel, from that channel's inputs", () => {
    const { byStretch } = collect();
    expect(byStretch.map(({ channel }) => channel.length)).toEqual([0, 20]);
    const [firstChannelExample] = byStretch[1]?.channel ?? [];
    expect(firstChannelExample?.output).toEqual([0.8, 0.1]);
    expect(firstChannelExample?.input[0]).toBeCloseTo(1, 1); // channel 2's own spread while swinging
    expect(firstChannelExample?.input[1]).toBeCloseTo(1, 1); // more stirred than the other channel
  });

  it("takes no channel examples while that channel is broken (not sending)", () => {
    const brokenChannel2 = frames.map((frame) => ({ ...frame, broken: [false, true] }));
    const { byStretch } = collectExamples(brokenChannel2, measure(), stretches, examplesPerSecond, 0);
    expect(byStretch.map(({ channel }) => channel.length)).toEqual([0, 0]);
    expect(byStretch.map(({ group }) => group.length)).toEqual([20, 20]);
  });

  it("pairs each group example with the group's inputs at that moment", () => {
    const { byStretch } = collect();
    expect(byStretch[0]?.group[0]?.input[0]).toBeCloseTo(0, 6); // average spread: both still
    expect(byStretch[1]?.group[0]?.input[0]).toBeCloseTo(0.5, 1); // one still, one swinging
  });

  it("flags stretches that start before the measurements have settled", () => {
    expect(collect(15 * SECOND).unsettled).toEqual([0]); // the first starts at 10 s
    expect(longestMemoryMs([{ ...SPREAD, memoryMs: 15 * SECOND }, SPREAD])).toBe(15 * SECOND);
    expect(longestMemoryMs([{ ...SPREAD, scale: { overMs: 12 * MINUTE, minimumRange: 1 } }])).toBe(12 * MINUTE);
  });

  it("refuses a stretch that is not in the recording, or a channel it does not have", () => {
    const late = [{ fromMs: 50_000, toMs: 70_000, outputs: [0, 0] }];
    expect(() => collectExamples(frames, measure(), late, 2, 0)).toThrow(
      /stretch 1 \(0:50-1:10\) runs past the end of the recording \(0:59\.9\)/,
    );
    const missing = [{ fromMs: 0, toMs: 1_000, channel: 4, channelOutputs: [0, 0] }];
    expect(() => collectExamples(frames, measure(), missing, 2, 0)).toThrow(/stretch 1 names ch5, but the recording has 2 channels/);
  });
});
