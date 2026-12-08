// Trains the models from a training plan (npm run train -- <plan.json>):
// trainFromPlan runs each listed recording through the channel measurements
// at full speed, takes choir and battery lessons through each stretch (a
// battery's inputs as if it had played nothing yet: a recording holds no
// notes), adds the described situations (and the delta's, for its own two
// models, when it is on), trains each model that has lessons, saves them to
// the lessons files, and prints how closely each stretch is reproduced.
// whyTrain says whether training is needed (--if-needed: only when a lessons
// file is missing, older than the plan, or made for other inputs). Is handed
// its settings; loads the config only when run from the command line.
// No OSC, no sound.
import { existsSync, mkdirSync, readFileSync, statSync } from "node:fs";
import { dirname } from "node:path";
import { pathToFileURL } from "node:url";
import { loadConfig, type Config } from "./config.js";
import type { RapidLibEngine } from "./engines/rapidlib.js";
import { describeSignalTime } from "./measurements/index.js";
import { createRapidLibModels } from "./rapidlib-models.js";
import { parseCsv } from "./signal/index.js";
import { collectLessons, readTrainingPlan, type Lesson } from "./training.js";

/** How far, on average, a model's outputs land from the ones asked for. */
function averageMiss(engine: RapidLibEngine, lessons: readonly Lesson[]): number {
  const misses = lessons.flatMap(({ input, output }) =>
    engine.run(input).map((value, index) => Math.abs(value - (output[index] ?? value))),
  );
  return misses.reduce((sum, miss) => sum + miss, 0) / Math.max(1, misses.length);
}

/** Trains from the plan and saves the lessons; returns how many lessons each model was trained on (0 = left as it was). */
export async function trainFromPlan(
  planPath: string,
  config: Config,
  { print }: { print: (line: string) => void },
): Promise<{ choir: number; battery: number; deltaChoir: number; deltaBattery: number }> {
  const models = createRapidLibModels(config);
  const plan = readTrainingPlan(JSON.parse(readFileSync(planPath, "utf8")), { outputCount: config.outputCount, ...models });

  const report: { label: string; choir?: Lesson[]; battery?: Lesson[]; deltaChoir?: Lesson[]; deltaBattery?: Lesson[] }[] = [];
  for (const recording of plan.recordings) {
    const frames = parseCsv(readFileSync(recording.file, "utf8"));
    const measurer = models.createMeasurer();
    const played = models.createPlayedNotes();
    const { byStretch, unsettled } = collectLessons(
      frames,
      (frame) => {
        const snapshot = measurer.measure(frame);
        const ids = frame.channels.map((_, channel) => channel + 1);
        return { ...snapshot, perChannel: models.batteryInputsOf(snapshot.perChannel, frame.channels, ids, played, frame.t) };
      },
      recording.stretches,
      plan.lessonsPerSecond,
      models.settleMs,
    );
    recording.stretches.forEach(({ fromMs, toMs, channel }, index) => {
      const { choir = [], battery = [] } = byStretch[index] ?? {};
      for (const { input, output } of choir) models.choir.addLesson(input, output);
      for (const { input, output } of battery) models.battery.addLesson(input, output);
      const which = channel === undefined ? "" : ` ch${channel + 1}`;
      report.push({
        label: `${recording.file} ${describeSignalTime(fromMs)}-${describeSignalTime(toMs)}${which}`,
        choir,
        battery,
      });
      if (unsettled.includes(index)) {
        print(
          `WARNING: ${recording.file} stretch ${index + 1} starts at ${describeSignalTime(fromMs)}, before the ` +
            `measurements have settled (${describeSignalTime(models.settleMs)} in). ` +
            "Its lessons may not mean what they will mean live.",
        );
      }
    });
  }

  for (const { description, battery, choir, weight } of plan.situations) {
    const repeat = <T>(lesson: T | undefined): T[] => (lesson === undefined ? [] : Array.from({ length: weight }, () => lesson));
    for (const { input, output } of repeat(choir)) models.choir.addLesson(input, output);
    for (const { input, output } of repeat(battery)) models.battery.addLesson(input, output);
    report.push({ label: `situation: ${description}`, choir: repeat(choir), battery: repeat(battery) });
  }
  // The delta's situations teach its own models, when it is on.
  if (models.delta === undefined && plan.delta.length > 0) print("the delta is switched off (no delta setting); its situations are left out");
  for (const { description, battery, choir, weight } of models.delta === undefined ? [] : plan.delta) {
    const repeat = <T>(lesson: T | undefined): T[] => (lesson === undefined ? [] : Array.from({ length: weight }, () => lesson));
    for (const { input, output } of repeat(choir)) models.delta?.choir.addLesson(input, output);
    for (const { input, output } of repeat(battery)) models.delta?.battery.addLesson(input, output);
    report.push({ label: `delta: ${description}`, deltaChoir: repeat(choir), deltaBattery: repeat(battery) });
  }

  for (const { name, engine, file } of trainees(models, config)) {
    if (engine.lessonCount === 0) {
      print(`${name} model: no lessons in this plan; ${file} left as it was`);
      continue;
    }
    const startedAt = Date.now();
    engine.train();
    print(`${name} model: trained on ${engine.lessonCount} lessons in ${((Date.now() - startedAt) / 1000).toFixed(1)} s`);
    for (const stretch of report) {
      const lessons = stretch[name] ?? [];
      if (lessons.length === 0) continue;
      print(`  ${stretch.label}: ${lessons.length} lessons, outputs off by ${averageMiss(engine, lessons).toFixed(3)} on average`);
    }
    mkdirSync(dirname(file), { recursive: true });
    engine.saveLessons(file);
    print(`  saved to ${file}`);
  }
  return {
    choir: models.choir.lessonCount,
    battery: models.battery.lessonCount,
    deltaChoir: models.delta?.choir.lessonCount ?? 0,
    deltaBattery: models.delta?.battery.lessonCount ?? 0,
  };
}

/** Every model to train, with its lessons file: the choir's and the battery's, and the delta's two when it is on. */
function trainees(models: ReturnType<typeof createRapidLibModels>, config: Config) {
  const { choir, battery, deltaChoir, deltaBattery } = config.lessons;
  return [
    { name: "choir" as const, engine: models.choir, file: choir },
    { name: "battery" as const, engine: models.battery, file: battery },
    ...(models.delta === undefined
      ? []
      : [
          { name: "deltaChoir" as const, engine: models.delta.choir, file: deltaChoir },
          { name: "deltaBattery" as const, engine: models.delta.battery, file: deltaBattery },
        ]),
  ];
}

/** Why the lessons must be made again from the plan (missing, older than the plan, made for other inputs), or undefined if they are up to date. */
export function whyTrain(planPath: string, config: Config): string | undefined {
  for (const { name, engine, file } of trainees(createRapidLibModels(config), config)) {
    if (!existsSync(file)) return `there are no ${name} lessons at ${file}`;
    if (statSync(file).mtimeMs < statSync(planPath).mtimeMs) return `the plan changed after the ${name} lessons were made`;
    const misfit = engine.fits(file);
    if (misfit !== undefined) return `the ${name} lessons do not fit the program: ${misfit}`;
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
        console.log("the lessons are up to date with the plan; not training");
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
