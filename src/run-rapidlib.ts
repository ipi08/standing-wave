// Entry script with RapidLib as the learning engine: loads the config and the
// trained examples (npm run train), then plugs the parts together in four
// steps (see below), sending the outputs to the configured host and port for
// whatever listens there. Prints a status line once a second. Failures are
// printed and the run carries on.
import { loadConfig, type Config } from "./config.js";
import { RapidLibEngine } from "./engines/rapidlib.js";
import { SessionLogger } from "./logger.js";
import {
  Measurer,
  describeMeasurements,
  listMeasurements,
  startMeasurementStream,
  type MeasurementStream,
} from "./measurements/index.js";
import { OscSender } from "./osc/index.js";
import { createSignalSource, parseRunOptions, type RunOptions } from "./run-options.js";

/** Bad flags, settings or examples stop the program before anything starts. */
async function readStartUp(): Promise<{ options: RunOptions; config: Config; rapidlib: RapidLibEngine }> {
  try {
    const options = parseRunOptions(process.argv.slice(2));
    const config = await loadConfig();
    const rapidlib = new RapidLibEngine({
      inputCount: config.measurements.length,
      outputCount: config.outputCount,
      inputs: config.measurements,
    });
    try {
      rapidlib.loadExamples(config.rapidlib.examplesFile);
    } catch (error) {
      const missing = (error as NodeJS.ErrnoException).code === "ENOENT";
      throw missing ? new Error(`No examples at ${config.rapidlib.examplesFile}: run npm run train -- <plan.json> first`) : error;
    }
    return { options, config, rapidlib };
  } catch (error) {
    console.error((error as Error).message);
    process.exit(2);
  }
}

const reportError = (error: Error): void => console.error(`ERROR: ${error.message}`);

const { options, config, rapidlib } = await readStartUp();
const { source, description, onEnd, onError } = createSignalSource(options, config.readingIntervalMs, config.liveInput);
const output = new OscSender(
  { address: config.output.address, length: config.outputCount },
  config.output.port,
  config.output.host,
);
const logger = new SessionLogger({ measurementCount: config.measurements.length, outputCount: config.outputCount });
onError(reportError);

// Step 1: the signal -> measurements, sent on sendRateHz times a second.
// Steps 2 and 3: RapidLib maps them to outputs (clamped to 0-1), in-process.
// Step 4: log, pairing the outputs with the measurements -> the output.
let latestOutputs: number[] | undefined;
const stream: MeasurementStream = startMeasurementStream({
  source,
  measurer: new Measurer(config.measurements),
  rateHz: config.sendRateHz,
  send: (measurements, simulatedTimeMs) => {
    const outputs = rapidlib.run(measurements);
    latestOutputs = outputs;
    logger.log(simulatedTimeMs, measurements, outputs);
    return output.send(outputs);
  },
  onError: reportError,
});

console.log(description);
console.log(`RapidLib: ${rapidlib.exampleCount} examples from ${config.rapidlib.examplesFile}; measurements ${config.sendRateHz} times a second:`);
console.log(listMeasurements(config.measurements));
console.log(`output: ${config.output.address} to ${config.output.host}:${config.output.port}`);
console.log(`logging to ${logger.path}. Ctrl-C to stop.`);

const status = setInterval(() => {
  const latest = stream.latest;
  if (latest === undefined || latestOutputs === undefined) return;
  const outputs = latestOutputs.map((value) => value.toFixed(2)).join(" ");
  console.log(`${describeMeasurements(latest.simulatedTimeMs, latest.measurements)}  |  outputs ${outputs}`);
}, 1_000);

async function shutdown(exitCode: number): Promise<void> {
  clearInterval(status);
  stream.stop();
  await output.close();
  logger.close();
  process.exit(exitCode);
}

onEnd(() => {
  console.log("reached the end of the CSV file");
  void shutdown(0);
});
process.on("SIGINT", () => void shutdown(0));
process.on("SIGTERM", () => void shutdown(0));
