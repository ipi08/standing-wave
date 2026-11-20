// Trains RapidLib from a training plan (npm run train -- <plan.json>): runs
// each listed recording through the configured measurements at full speed,
// takes examples through each stretch, trains, saves the examples to
// rapidlib.examplesFile, and prints how closely each stretch is reproduced.
// Offline: no OSC, no sound.
import { mkdirSync, readFileSync } from "node:fs";
import { dirname } from "node:path";
import { loadConfig } from "./config.js";
import { RapidLibEngine } from "./engines/rapidlib.js";
import { describeSignalTime } from "./measurements/index.js";
import { parseCsv } from "./signal/index.js";
import { collectExamples, longestMemoryMs, readTrainingPlan, type Example } from "./training.js";

const planPath = process.argv[2];
if (planPath === undefined) {
  console.error("Usage: npm run train -- <training plan .json>");
  process.exit(2);
}

try {
  const config = await loadConfig();
  const plan = readTrainingPlan(JSON.parse(readFileSync(planPath, "utf8")), config.outputCount);
  const engine = new RapidLibEngine({
    inputCount: config.measurements.length,
    outputCount: config.outputCount,
    inputs: config.measurements,
  });

  const byStretch: { label: string; examples: Example[] }[] = [];
  for (const recording of plan.recordings) {
    const frames = parseCsv(readFileSync(recording.file, "utf8"));
    const { byStretch: examplesOf, unsettled } = collectExamples(
      frames,
      config.measurements,
      recording.stretches,
      plan.examplesPerSecond,
    );
    recording.stretches.forEach(({ fromMs, toMs }, index) => {
      const examples = examplesOf[index] ?? [];
      for (const { input, output } of examples) engine.addExample(input, output);
      byStretch.push({ label: `${recording.file} ${describeSignalTime(fromMs)}-${describeSignalTime(toMs)}`, examples });
      if (unsettled.includes(index)) {
        console.warn(
          `WARNING: ${recording.file} stretch ${index + 1} starts at ${describeSignalTime(fromMs)}, before the ` +
            `measurements have settled (the longest looks back ${describeSignalTime(longestMemoryMs(config.measurements))}). ` +
            "Its examples may not mean what they will mean live.",
        );
      }
    });
  }

  const startedAt = Date.now();
  engine.train();
  console.log(`trained on ${engine.exampleCount} examples in ${((Date.now() - startedAt) / 1000).toFixed(1)} s`);

  // How far, on average, the trained outputs land from the ones asked for.
  for (const { label, examples } of byStretch) {
    const misses = examples.flatMap(({ input, output }) =>
      engine.run(input).map((value, index) => Math.abs(value - (output[index] ?? value))),
    );
    const average = misses.reduce((sum, miss) => sum + miss, 0) / Math.max(1, misses.length);
    console.log(`  ${label}: ${examples.length} examples, outputs off by ${average.toFixed(3)} on average`);
  }

  mkdirSync(dirname(config.rapidlib.examplesFile), { recursive: true });
  engine.saveExamples(config.rapidlib.examplesFile);
  console.log(`saved the examples to ${config.rapidlib.examplesFile}`);
} catch (error) {
  console.error(`ERROR: ${(error as Error).message}`);
  process.exit(1);
}
