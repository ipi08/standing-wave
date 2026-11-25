// Trains RapidLib's two models from a training plan (npm run train --
// <plan.json>): trainFromPlan runs each listed recording through the channel
// measurements at full speed, takes group and channel examples through each
// stretch (a battery's inputs as if it had played nothing yet: a recording
// holds no notes), adds the described situations, trains each model that has
// examples, saves them to rapidlib.groupExamplesFile / channelExamplesFile,
// and prints how closely each stretch is reproduced. whyTrain says whether
// training is needed (--if-needed: only when an examples file is missing,
// older than the plan, or made for other inputs). Is handed its settings;
// loads the config only when run from the command line. No OSC, no sound.
import { existsSync, mkdirSync, readFileSync, statSync } from "node:fs";
import { dirname } from "node:path";
import { pathToFileURL } from "node:url";
import { loadConfig, type Config } from "./config.js";
import type { RapidLibEngine } from "./engines/rapidlib.js";
import { describeSignalTime } from "./measurements/index.js";
import { createRapidLibModels } from "./rapidlib-models.js";
import { parseCsv } from "./signal/index.js";
import { collectExamples, readTrainingPlan, type Example } from "./training.js";

/** How far, on average, a model's outputs land from the ones asked for. */
function averageMiss(engine: RapidLibEngine, examples: readonly Example[]): number {
  const misses = examples.flatMap(({ input, output }) =>
    engine.run(input).map((value, index) => Math.abs(value - (output[index] ?? value))),
  );
  return misses.reduce((sum, miss) => sum + miss, 0) / Math.max(1, misses.length);
}

/** Trains from the plan and saves the examples; returns how many examples each model was trained on (0 = left as it was). */
export async function trainFromPlan(
  planPath: string,
  config: Config,
  { print }: { print: (line: string) => void },
): Promise<{ group: number; channel: number }> {
  const models = createRapidLibModels(config);
  const plan = readTrainingPlan(JSON.parse(readFileSync(planPath, "utf8")), { outputCount: config.outputCount, ...models });

  const report: { label: string; group: Example[]; channel: Example[] }[] = [];
  for (const recording of plan.recordings) {
    const frames = parseCsv(readFileSync(recording.file, "utf8"));
    const measurer = models.createMeasurer();
    const played = models.createPlayedNotes();
    const { byStretch, unsettled } = collectExamples(
      frames,
      (frame) => {
        const snapshot = measurer.measure(frame);
        const ids = frame.channels.map((_, channel) => channel + 1);
        return { ...snapshot, perChannel: models.channelInputsOf(snapshot.perChannel, frame.channels, ids, played, frame.t) };
      },
      recording.stretches,
      plan.examplesPerSecond,
      models.settleMs,
    );
    recording.stretches.forEach(({ fromMs, toMs, channel }, index) => {
      const { group = [], channel: channelExamples = [] } = byStretch[index] ?? {};
      for (const { input, output } of group) models.group.addExample(input, output);
      for (const { input, output } of channelExamples) models.channel.addExample(input, output);
      const which = channel === undefined ? "" : ` ch${channel + 1}`;
      report.push({
        label: `${recording.file} ${describeSignalTime(fromMs)}-${describeSignalTime(toMs)}${which}`,
        group,
        channel: channelExamples,
      });
      if (unsettled.includes(index)) {
        print(
          `WARNING: ${recording.file} stretch ${index + 1} starts at ${describeSignalTime(fromMs)}, before the ` +
            `measurements have settled (${describeSignalTime(models.settleMs)} in). ` +
            "Its examples may not mean what they will mean live.",
        );
      }
    });
  }

  for (const { description, channel, group, weight } of plan.situations) {
    const repeat = <T>(example: T | undefined): T[] => (example === undefined ? [] : Array.from({ length: weight }, () => example));
    for (const { input, output } of repeat(group)) models.group.addExample(input, output);
    for (const { input, output } of repeat(channel)) models.channel.addExample(input, output);
    report.push({ label: `situation: ${description}`, group: repeat(group), channel: repeat(channel) });
  }

  const files = { group: config.rapidlib.groupExamplesFile, channel: config.rapidlib.channelExamplesFile };
  for (const name of ["group", "channel"] as const) {
    const engine = models[name];
    if (engine.exampleCount === 0) {
      print(`${name} model: no examples in this plan; ${files[name]} left as it was`);
      continue;
    }
    const startedAt = Date.now();
    engine.train();
    print(`${name} model: trained on ${engine.exampleCount} examples in ${((Date.now() - startedAt) / 1000).toFixed(1)} s`);
    for (const stretch of report) {
      const examples = stretch[name];
      if (examples.length === 0) continue;
      print(`  ${stretch.label}: ${examples.length} examples, outputs off by ${averageMiss(engine, examples).toFixed(3)} on average`);
    }
    mkdirSync(dirname(files[name]), { recursive: true });
    engine.saveExamples(files[name]);
    print(`  saved to ${files[name]}`);
  }
  return { group: models.group.exampleCount, channel: models.channel.exampleCount };
}

/** Why the examples must be made again from the plan (missing, older than the plan, made for other inputs), or undefined if they are up to date. */
export function whyTrain(planPath: string, config: Config): string | undefined {
  const models = createRapidLibModels(config);
  const files = { group: config.rapidlib.groupExamplesFile, channel: config.rapidlib.channelExamplesFile };
  for (const name of ["group", "channel"] as const) {
    const file = files[name];
    if (!existsSync(file)) return `there are no ${name} examples at ${file}`;
    if (statSync(file).mtimeMs < statSync(planPath).mtimeMs) return `the plan changed after the ${name} examples were made`;
    const misfit = models[name].fits(file);
    if (misfit !== undefined) return `the ${name} examples do not fit the program: ${misfit}`;
  }
  return undefined;
}

async function main(): Promise<void> {
  const ifNeeded = process.argv.includes("--if-needed");
  const planPath = process.argv.slice(2).find((argument) => argument !== "--if-needed");
  if (planPath === undefined) {
    console.error("Usage: npm run train -- <training plan .json> [--if-needed]");
    process.exit(2);
  }
  try {
    const config = await loadConfig();
    if (ifNeeded) {
      const reason = whyTrain(planPath, config);
      if (reason === undefined) {
        console.log("the examples are up to date with the plan; not training");
        return;
      }
      console.log(`training, because ${reason}`);
    }
    await trainFromPlan(planPath, config, { print: (line) => console.log(line) });
  } catch (error) {
    console.error(`ERROR: ${(error as Error).message}`);
    process.exit(1);
  }
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) await main();
