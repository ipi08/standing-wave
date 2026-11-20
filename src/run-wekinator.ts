// Entry script with Wekinator as the learning engine: loads the config and
// plugs the parts together in four steps (see below), sending the outputs to
// the configured host and port for whatever listens there. Prints a status
// line once a second. Failures are printed and the run carries on, so a
// training session survives Wekinator not answering.
import { loadConfig, type Config } from "./config.js";
import { WekinatorEngine } from "./engines/wekinator.js";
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

/** Bad flags or settings stop the program before anything starts. */
async function readStartUp(): Promise<{ options: RunOptions; config: Config }> {
  try {
    return { options: parseRunOptions(process.argv.slice(2)), config: await loadConfig() };
  } catch (error) {
    console.error((error as Error).message);
    process.exit(2);
  }
}

const describeOutputs = (outputs: readonly number[] | undefined): string =>
  outputs === undefined ? "outputs: none yet" : `outputs ${outputs.map((value) => value.toFixed(2)).join(" ")}`;
const reportError = (error: Error): void => console.error(`ERROR: ${error.message}`);

const { options, config } = await readStartUp();
const { source, description, onEnd, onError, ready } = createSignalSource(options, config.readingIntervalMs, config.liveInput);
const wekinator = new WekinatorEngine({
  host: config.oscHost,
  ...config.wekinator,
  inputCount: config.measurements.length,
  outputCount: config.outputCount,
});
const output = new OscSender(
  { address: config.output.address, length: config.outputCount },
  config.output.port,
  config.output.host,
);
const logger = new SessionLogger({ measurementCount: config.measurements.length, outputCount: config.outputCount });
onError(reportError);
wekinator.onError(reportError);

// Steps 3 and 4: Wekinator's outputs (already clamped to 0-1) -> log, paired
// with the measurements that produced them -> the output.
let stream: MeasurementStream | undefined;
let latestOutputs: number[] | undefined;
wekinator.onOutputs((outputs) => {
  latestOutputs = outputs;
  const sent = stream?.latest;
  try {
    if (sent !== undefined) logger.log(sent.simulatedTimeMs, sent.measurements, outputs);
  } catch (error) {
    reportError(error as Error);
  }
  output.send(outputs).catch(reportError);
});

// Wekinator's listener starts before anything is sent, so no answer is missed.
await wekinator.start();

// Steps 1 and 2: the signal -> measurements -> Wekinator, sendRateHz times a second.
stream = startMeasurementStream({
  source,
  measurer: new Measurer(config.measurements),
  rateHz: config.sendRateHz,
  send: (measurements) => wekinator.send(measurements),
  onError: reportError,
});

// A live run that cannot hear the boards must stop, not run silently.
try {
  await ready();
} catch {
  // The error is already printed. (shutdown needs the status timer, not created yet.)
  stream.stop();
  await wekinator.close();
  logger.close();
  process.exit(2);
}

console.log(description);
console.log(`${wekinator.description}; measurements sent ${config.sendRateHz} times a second:`);
console.log(listMeasurements(config.measurements));
console.log(`output: ${config.output.address} to ${config.output.host}:${config.output.port}`);
console.log(`logging to ${logger.path}. Ctrl-C to stop.`);

const status = setInterval(() => {
  const latest = stream?.latest;
  if (latest === undefined) return;
  console.log(`${describeMeasurements(latest.simulatedTimeMs, latest.measurements)}  |  ${describeOutputs(latestOutputs)}`);
}, 1_000);

async function shutdown(exitCode: number): Promise<void> {
  clearInterval(status);
  stream?.stop();
  await Promise.all([wekinator.close(), output.close()]);
  logger.close();
  process.exit(exitCode);
}

onEnd(() => {
  console.log("reached the end of the CSV file");
  void shutdown(0);
});
process.on("SIGINT", () => void shutdown(0));
process.on("SIGTERM", () => void shutdown(0));
