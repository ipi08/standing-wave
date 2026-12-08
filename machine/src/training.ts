// Turns a training plan (a JSON file: stretches of recordings, and described
// situations, each with the outputs wanted for the choir and/or one battery)
// into lessons for the choir and battery models: readTrainingPlan checks the
// file and turns situations into lessons (a battery's outputs as a list, or
// by name with the rest at rest; the delta's situations, from the delta's
// inputs alone, into lessons for its own models), collectLessons runs a
// recording through a measurer and samples each stretch. parseTime and
// longestMemoryMs are its helpers.
// Pure: no file reading, config or engine imports.
import type { ChannelSnapshot, Measurement, NamedInput } from "./measurements/index.js";
import type { Frame } from "./signal/index.js";

export type Stretch = {
  fromMs: number;
  toMs: number;
  /** For the choir model. */
  choirOutputs?: number[];
  /** For the battery model: which channel of the recording (from 0) and the battery's outputs. */
  channel?: number;
  batteryOutputs?: number[];
};
/** One lesson for a model: these inputs should give these outputs. */
export type Lesson = { input: number[]; output: number[] };
/** A described moment: inputs set by name (the rest neutral), for either model or both, repeated `weight` times. */
export type Situation = { description: string; battery?: Lesson; choir?: Lesson; weight: number };
export type TrainingPlan = {
  lessonsPerSecond: number;
  recordings: { file: string; stretches: Stretch[] }[];
  situations: Situation[];
  /** Situations for the delta's own models: their inputs are the delta's alone. */
  delta: Situation[];
};
export type PlanSettings = {
  /** How many numbers the choir model gives. */
  outputCount: number;
  /** The battery model's outputs by name, and where each rests. */
  batteryOutputs: readonly NamedInput[];
  batteryInputs: readonly NamedInput[];
  choirInputs: readonly NamedInput[];
  deltaBatteryInputs: readonly NamedInput[];
  deltaChoirInputs: readonly NamedInput[];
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
function readBatteryOutputs(values: unknown, outputs: readonly NamedInput[], name: string): number[] {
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

type RawStretch = { from?: unknown; to?: unknown; choirOutputs?: unknown; channel?: unknown; batteryOutputs?: unknown };

function readStretch(raw: RawStretch, at: string, counts: PlanSettings): Stretch {
  const fromMs = parseTime(raw?.from, `${at}.from`);
  const toMs = parseTime(raw?.to, `${at}.to`);
  if (toMs <= fromMs) throw new Error(`${at}: to must be after from`);
  if (raw.choirOutputs === undefined && raw.channel === undefined && raw.batteryOutputs === undefined) {
    throw new Error(`${at} needs choirOutputs, batteryOutputs, or both`);
  }
  const stretch: Stretch = { fromMs, toMs };
  if (raw.choirOutputs !== undefined) stretch.choirOutputs = readOutputs(raw.choirOutputs, counts.outputCount, `${at}.choirOutputs`);
  if (raw.channel !== undefined || raw.batteryOutputs !== undefined) {
    const named = typeof raw.channel === "string" ? /^ch([1-9]\d*)$/.exec(raw.channel) : null;
    if (named === null) throw new Error(`${at}.channel must name a channel like "ch3", got ${JSON.stringify(raw.channel)}`);
    stretch.channel = Number(named[1]) - 1;
    stretch.batteryOutputs = readBatteryOutputs(raw.batteryOutputs, counts.batteryOutputs, `${at}.batteryOutputs`);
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
  batteryOutputs?: unknown;
  choir?: unknown;
  choirOutputs?: unknown;
  weight?: unknown;
};

/** `inputs`: the battery and choir inputs the situation may name (the main models' or the delta's), and what to call them. */
function readSituation(
  raw: RawSituation,
  at: string,
  settings: PlanSettings,
  inputs: { battery: readonly NamedInput[]; choir: readonly NamedInput[]; called: string },
): Situation {
  const wantsBattery = raw.battery !== undefined || raw.batteryOutputs !== undefined;
  const wantsChoir = raw.choir !== undefined || raw.choirOutputs !== undefined;
  if (!wantsBattery && !wantsChoir) throw new Error(`${at} needs battery and batteryOutputs, choir and choirOutputs, or both`);
  const weight = raw.weight ?? 10;
  if (typeof weight !== "number" || !Number.isInteger(weight) || weight < 1) {
    throw new Error(`${at}.weight must be a whole number above 0, got ${JSON.stringify(weight)}`);
  }
  const situation: Situation = { description: typeof raw.situation === "string" ? raw.situation : at, weight };
  if (wantsBattery) {
    situation.battery = {
      input: readInputs(raw.battery, inputs.battery, `${at}.battery`, `${inputs.called}battery`),
      output: readBatteryOutputs(raw.batteryOutputs, settings.batteryOutputs, `${at}.batteryOutputs`),
    };
  }
  if (wantsChoir) {
    situation.choir = {
      input: readInputs(raw.choir, inputs.choir, `${at}.choir`, `${inputs.called}choir`),
      output: readOutputs(raw.choirOutputs, settings.outputCount, `${at}.choirOutputs`),
    };
  }
  return situation;
}

/** Checks a parsed training file; errors name the field. */
export function readTrainingPlan(raw: unknown, counts: PlanSettings): TrainingPlan {
  const plan = (raw ?? {}) as { lessonsPerSecond?: unknown; recordings?: unknown; situations?: unknown; delta?: unknown };
  const lessonsPerSecond = plan.lessonsPerSecond ?? 1;
  if (typeof lessonsPerSecond !== "number" || !(lessonsPerSecond > 0)) {
    throw new Error(`lessonsPerSecond must be a positive number, got ${JSON.stringify(lessonsPerSecond)}`);
  }
  const rawRecordings = plan.recordings ?? [];
  const rawSituations = plan.situations ?? [];
  const rawDelta = plan.delta ?? [];
  if (!Array.isArray(rawRecordings)) throw new Error("recordings must be a list of { file, stretches }");
  if (!Array.isArray(rawSituations)) throw new Error("situations must be a list");
  if (!Array.isArray(rawDelta)) throw new Error("delta must be a list of situations");
  if (rawRecordings.length === 0 && rawSituations.length === 0) {
    throw new Error("a plan needs recordings, situations, or both");
  }
  const main = { battery: counts.batteryInputs, choir: counts.choirInputs, called: "" };
  const situations = rawSituations.map((situation: RawSituation, index) =>
    readSituation(situation ?? {}, `situations[${index}]`, counts, main),
  );
  const deltaInputs = { battery: counts.deltaBatteryInputs, choir: counts.deltaChoirInputs, called: "delta " };
  const delta = rawDelta.map((situation: RawSituation, index) => readSituation(situation ?? {}, `delta[${index}]`, counts, deltaInputs));
  const recordings = rawRecordings.map((recording: { file?: unknown; stretches?: unknown }, r) => {
    const where = `recordings[${r}]`;
    if (typeof recording?.file !== "string" || recording.file === "") throw new Error(`${where}.file must be a path`);
    if (!Array.isArray(recording.stretches)) throw new Error(`${where}.stretches must be a list`);
    const stretches = recording.stretches.map((stretch: RawStretch, e) => readStretch(stretch, `${where}.stretches[${e}]`, counts));
    return { file: recording.file, stretches };
  });
  return { lessonsPerSecond, recordings, situations, delta };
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
 * the measurements see what they would live) and takes `lessonsPerSecond`
 * lessons through each stretch, timed from the recording's first frame:
 * choir lessons (the measurer's group inputs) where it has `choirOutputs`,
 * battery lessons (that channel's inputs) where it names a channel. `unsettled` lists the stretches (by
 * index) that start before `settleMs`.
 */
export function collectLessons(
  frames: readonly Frame[],
  measure: (frame: Frame) => ChannelSnapshot,
  stretches: readonly Stretch[],
  lessonsPerSecond: number,
  settleMs: number,
): { byStretch: { choir: Lesson[]; battery: Lesson[] }[]; unsettled: number[] } {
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
  const stepMs = 1000 / lessonsPerSecond;
  const moments = stretches
    .flatMap(({ fromMs, toMs }, stretch) =>
      Array.from({ length: Math.round((toMs - fromMs) / stepMs) }, (_, i) => ({ atMs: fromMs + i * stepMs, stretch })),
    )
    .sort((a, b) => a.atMs - b.atMs);

  const byStretch = stretches.map(() => ({ choir: [] as Lesson[], battery: [] as Lesson[] }));
  let next = 0;
  let latest: ChannelSnapshot | undefined;
  for (const frame of frames) {
    const elapsedMs = frame.t - start;
    // A moment takes the measurements as they stood at the last frame before it.
    for (let moment = moments[next]; moment !== undefined && moment.atMs < elapsedMs; moment = moments[++next]) {
      const { choirOutputs, channel, batteryOutputs } = stretches[moment.stretch] ?? {};
      const collected = byStretch[moment.stretch];
      if (latest === undefined || collected === undefined) continue;
      if (choirOutputs !== undefined) collected.choir.push({ input: [...latest.group], output: [...choirOutputs] });
      // A broken channel's inputs are filled in, not the battery: nothing to learn from.
      if (channel !== undefined && batteryOutputs !== undefined && !latest.broken[channel]) {
        collected.battery.push({ input: [...(latest.perChannel[channel] ?? [])], output: [...batteryOutputs] });
      }
    }
    latest = measure(frame);
  }

  const unsettled = stretches.flatMap(({ fromMs }, index) => (fromMs < settleMs ? [index] : []));
  return { byStretch, unsettled };
}
