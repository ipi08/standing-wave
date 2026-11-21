// Turns a training plan (a JSON file: stretches of recordings, and described
// situations, each with the outputs wanted for the whole group and/or one
// battery) into examples for the group and channel models: readTrainingPlan
// checks the file and turns situations into examples (a battery's outputs as
// a list, or by name with the rest at rest), collectExamples runs a
// recording through a measurer and samples each stretch. parseTime and
// longestMemoryMs are its helpers.
// Pure: no file reading, config or engine imports.
import type { ChannelSnapshot, Measurement, NamedInput } from "./measurements/index.js";
import type { Frame } from "./signal/index.js";

export type Stretch = {
  fromMs: number;
  toMs: number;
  /** For the group model. */
  outputs?: number[];
  /** For the channel model: which channel (from 0) and its outputs. */
  channel?: number;
  channelOutputs?: number[];
};
export type Example = { input: number[]; output: number[] };
/** A described moment: inputs set by name (the rest neutral), for either model or both, repeated `weight` times. */
export type Situation = { description: string; channel?: Example; group?: Example; weight: number };
export type TrainingPlan = {
  examplesPerSecond: number;
  recordings: { file: string; stretches: Stretch[] }[];
  situations: Situation[];
};
export type PlanSettings = {
  outputCount: number;
  /** The channel model's outputs by name, and where each rests. */
  channelOutputs: readonly NamedInput[];
  channelInputs: readonly NamedInput[];
  groupInputs: readonly NamedInput[];
};

/** Reads "h:mm:ss", "m:ss", "ss" (decimals allowed) or a number of seconds, into ms. */
export function parseTime(value: unknown, name: string): number {
  const parts = typeof value === "number" ? [value] : typeof value === "string" ? value.split(":").map(Number) : [];
  const valid = parts.length >= 1 && parts.length <= 3 && parts.every((part) => Number.isFinite(part) && part >= 0);
  if (!valid) throw new Error(`${name}: ${JSON.stringify(value)} is not a time (use h:mm:ss, m:ss or seconds)`);
  return Math.round(parts.reduce((total, part) => total * 60 + part, 0) * 1000);
}

/** e.g. 70_000 -> "1:10", 59_900 -> "0:59.9" */
function describeTime(ms: number): string {
  const seconds = ms / 1000;
  const minutes = Math.floor(seconds / 60);
  const rest = +(seconds - minutes * 60).toFixed(1);
  return `${minutes}:${rest < 10 ? "0" : ""}${rest}`;
}

function readOutputs(values: unknown, count: number, name: string): number[] {
  const ok =
    Array.isArray(values) &&
    values.length === count &&
    values.every((value) => typeof value === "number" && value >= 0 && value <= 1);
  if (!ok) throw new Error(`${name} needs ${count} numbers 0-1, got ${JSON.stringify(values)}`);
  return values as number[];
}

/** A battery's outputs: a list of all of them, or some by name with the rest at rest. */
function readChannelOutputs(values: unknown, outputs: readonly NamedInput[], name: string): number[] {
  if (typeof values !== "object" || values === null || Array.isArray(values)) return readOutputs(values, outputs.length, name);
  const vector = outputs.map((output) => output.neutral);
  for (const [key, value] of Object.entries(values)) {
    const index = outputs.findIndex((output) => output.name === key);
    if (index === -1) throw new Error(`${name}: no output called "${key}"; the outputs are: ${outputs.map((output) => output.name).join(", ")}`);
    if (typeof value !== "number" || !(value >= 0 && value <= 1)) throw new Error(`${name}[${JSON.stringify(key)}] must be 0-1, got ${JSON.stringify(value)}`);
    vector[index] = value;
  }
  return vector;
}

type RawExample = { from?: unknown; to?: unknown; outputs?: unknown; channel?: unknown; channelOutputs?: unknown };

function readStretch(example: RawExample, at: string, counts: PlanSettings): Stretch {
  const fromMs = parseTime(example?.from, `${at}.from`);
  const toMs = parseTime(example?.to, `${at}.to`);
  if (toMs <= fromMs) throw new Error(`${at}: to must be after from`);
  if (example.outputs === undefined && example.channel === undefined && example.channelOutputs === undefined) {
    throw new Error(`${at} needs outputs, channelOutputs, or both`);
  }
  const stretch: Stretch = { fromMs, toMs };
  if (example.outputs !== undefined) stretch.outputs = readOutputs(example.outputs, counts.outputCount, `${at}.outputs`);
  if (example.channel !== undefined || example.channelOutputs !== undefined) {
    const named = typeof example.channel === "string" ? /^ch([1-9]\d*)$/.exec(example.channel) : null;
    if (named === null) throw new Error(`${at}.channel must name a channel like "ch3", got ${JSON.stringify(example.channel)}`);
    stretch.channel = Number(named[1]) - 1;
    stretch.channelOutputs = readChannelOutputs(example.channelOutputs, counts.channelOutputs, `${at}.channelOutputs`);
  }
  return stretch;
}

/** Builds an input list from values given by name, the rest at their neutral value. */
function readInputs(values: unknown, inputs: readonly NamedInput[], at: string, which: string): number[] {
  if (typeof values !== "object" || values === null || Array.isArray(values)) {
    throw new Error(`${at} must list inputs by name, e.g. { "spike strength": 0.8 }`);
  }
  const vector = inputs.map((input) => input.neutral);
  for (const [name, value] of Object.entries(values)) {
    const index = inputs.findIndex((input) => input.name === name);
    if (index === -1) {
      throw new Error(`${at}: no input called "${name}"; the ${which} inputs are: ${inputs.map((input) => input.name).join(", ")}`);
    }
    if (typeof value !== "number" || !(value >= -1 && value <= 1)) {
      throw new Error(`${at}[${JSON.stringify(name)}] must be a number from -1 to 1, got ${JSON.stringify(value)}`);
    }
    vector[index] = value;
  }
  return vector;
}

type RawSituation = {
  situation?: unknown;
  battery?: unknown;
  channelOutputs?: unknown;
  group?: unknown;
  outputs?: unknown;
  weight?: unknown;
};

function readSituation(raw: RawSituation, at: string, settings: PlanSettings): Situation {
  const wantsChannel = raw.battery !== undefined || raw.channelOutputs !== undefined;
  const wantsGroup = raw.group !== undefined || raw.outputs !== undefined;
  if (!wantsChannel && !wantsGroup) throw new Error(`${at} needs battery and channelOutputs, group and outputs, or both`);
  const weight = raw.weight ?? 10;
  if (typeof weight !== "number" || !Number.isInteger(weight) || weight < 1) {
    throw new Error(`${at}.weight must be a whole number above 0, got ${JSON.stringify(weight)}`);
  }
  const situation: Situation = { description: typeof raw.situation === "string" ? raw.situation : at, weight };
  if (wantsChannel) {
    situation.channel = {
      input: readInputs(raw.battery, settings.channelInputs, `${at}.battery`, "battery"),
      output: readChannelOutputs(raw.channelOutputs, settings.channelOutputs, `${at}.channelOutputs`),
    };
  }
  if (wantsGroup) {
    situation.group = {
      input: readInputs(raw.group, settings.groupInputs, `${at}.group`, "group"),
      output: readOutputs(raw.outputs, settings.outputCount, `${at}.outputs`),
    };
  }
  return situation;
}

/** Checks a parsed training file; errors name the field. */
export function readTrainingPlan(raw: unknown, counts: PlanSettings): TrainingPlan {
  const plan = (raw ?? {}) as { examplesPerSecond?: unknown; recordings?: unknown; situations?: unknown };
  const examplesPerSecond = plan.examplesPerSecond ?? 1;
  if (typeof examplesPerSecond !== "number" || !(examplesPerSecond > 0)) {
    throw new Error(`examplesPerSecond must be a positive number, got ${JSON.stringify(examplesPerSecond)}`);
  }
  const rawRecordings = plan.recordings ?? [];
  const rawSituations = plan.situations ?? [];
  if (!Array.isArray(rawRecordings)) throw new Error("recordings must be a list of { file, examples }");
  if (!Array.isArray(rawSituations)) throw new Error("situations must be a list");
  if (rawRecordings.length === 0 && rawSituations.length === 0) {
    throw new Error("a plan needs recordings, situations, or both");
  }
  const situations = rawSituations.map((situation: RawSituation, index) =>
    readSituation(situation ?? {}, `situations[${index}]`, counts),
  );
  const recordings = rawRecordings.map((recording: { file?: unknown; examples?: unknown }, r) => {
    const where = `recordings[${r}]`;
    if (typeof recording?.file !== "string" || recording.file === "") throw new Error(`${where}.file must be a path`);
    if (!Array.isArray(recording.examples)) throw new Error(`${where}.examples must be a list`);
    const stretches = recording.examples.map((example: RawExample, e) => readStretch(example, `${where}.examples[${e}]`, counts));
    return { file: recording.file, stretches };
  });
  return { examplesPerSecond, recordings, situations };
}

/**
 * How far back the measurements look, at most: the largest setting ending in
 * "Ms" (memories, windows, scaling ranges), except how often they listen.
 * Values before this much signal has passed have not settled.
 */
export function longestMemoryMs(measurements: readonly Measurement[]): number {
  const largest = (settings: object): number =>
    Math.max(
      0,
      ...Object.entries(settings).map(([key, value]) =>
        typeof value === "object" && value !== null
          ? largest(value)
          : key.endsWith("Ms") && key !== "everyMs" && typeof value === "number"
            ? value
            : 0,
      ),
    );
  return Math.max(0, ...measurements.map(largest));
}

/**
 * Runs the recording's frames through `measure` (every frame, in order, so
 * the measurements see what they would live) and takes `examplesPerSecond`
 * examples through each stretch, timed from the recording's first frame:
 * group examples where it has `outputs`, channel examples (that channel's
 * inputs) where it names a channel. `unsettled` lists the stretches (by
 * index) that start before `settleMs`.
 */
export function collectExamples(
  frames: readonly Frame[],
  measure: (frame: Frame) => ChannelSnapshot,
  stretches: readonly Stretch[],
  examplesPerSecond: number,
  settleMs: number,
): { byStretch: { group: Example[]; channel: Example[] }[]; unsettled: number[] } {
  const start = frames[0]?.t ?? 0;
  const endMs = (frames.at(-1)?.t ?? 0) - start;
  const channelCount = frames[0]?.channels.length ?? 0;
  stretches.forEach(({ fromMs, toMs, channel }, index) => {
    if (toMs > endMs) {
      throw new Error(
        `stretch ${index + 1} (${describeTime(fromMs)}-${describeTime(toMs)}) runs past the end of the recording (${describeTime(endMs)})`,
      );
    }
    if (channel !== undefined && channel >= channelCount) {
      throw new Error(`stretch ${index + 1} names ch${channel + 1}, but the recording has ${channelCount} channels`);
    }
  });

  // Every sampling moment, in time order, with the stretch it belongs to.
  const stepMs = 1000 / examplesPerSecond;
  const moments = stretches
    .flatMap(({ fromMs, toMs }, stretch) =>
      Array.from({ length: Math.round((toMs - fromMs) / stepMs) }, (_, i) => ({ atMs: fromMs + i * stepMs, stretch })),
    )
    .sort((a, b) => a.atMs - b.atMs);

  const byStretch = stretches.map(() => ({ group: [] as Example[], channel: [] as Example[] }));
  let next = 0;
  let latest: ChannelSnapshot | undefined;
  for (const frame of frames) {
    const elapsedMs = frame.t - start;
    // A moment takes the measurements as they stood at the last frame before it.
    for (let moment = moments[next]; moment !== undefined && moment.atMs < elapsedMs; moment = moments[++next]) {
      const { outputs, channel, channelOutputs } = stretches[moment.stretch] ?? {};
      const collected = byStretch[moment.stretch];
      if (latest === undefined || collected === undefined) continue;
      if (outputs !== undefined) collected.group.push({ input: [...latest.group], output: [...outputs] });
      // A broken channel's inputs are filled in, not the moss: nothing to learn from.
      if (channel !== undefined && channelOutputs !== undefined && !latest.broken[channel]) {
        collected.channel.push({ input: [...(latest.perChannel[channel] ?? [])], output: [...channelOutputs] });
      }
    }
    latest = measure(frame);
  }

  const unsettled = stretches.flatMap(({ fromMs }, index) => (fromMs < settleMs ? [index] : []));
  return { byStretch, unsettled };
}
