// Entry script with Wekinator as the learning engine and SuperCollider as the
// destination: simulator or CSV replay -> measurements -> Wekinator; Wekinator's
// outputs -> clamp -> session log -> SuperCollider. Prints a status line once a
// second. Failures are printed and the run carries on, so training can continue.
import { SEND_RATE_HZ } from "./constants.js";
import { WekinatorEngine } from "./engines/wekinator.js";
import { SessionLogger } from "./logger.js";
import { SuperColliderLink } from "./osc/index.js";
import { describeMeasurements, listMeasurements, startRelay } from "./relay/index.js";
import { createSignalSource, parseRunOptions, type RunOptions } from "./run-options.js";

function readOptions(): RunOptions {
  try {
    return parseRunOptions(process.argv.slice(2));
  } catch (error) {
    console.error((error as Error).message);
    process.exit(2);
  }
}

const describeOutputs = (outputs: readonly number[] | undefined): string =>
  outputs === undefined ? "outputs: none yet" : `outputs ${outputs.map((value) => value.toFixed(2)).join(" ")}`;

const options = readOptions();
const { source, description, onEnd } = createSignalSource(options);
const engine = new WekinatorEngine();
const destination = new SuperColliderLink();
const logger = new SessionLogger();

const relay = await startRelay({
  source,
  engine,
  destination,
  logger,
  onError: (error) => console.error(`ERROR: ${error.message}`),
});

console.log(description);
console.log(`${engine.description}; measurements sent ${SEND_RATE_HZ} times a second:`);
console.log(listMeasurements());
console.log(destination.description);
console.log(`logging to ${logger.path}. Ctrl-C to stop.`);

const status = setInterval(() => {
  const latest = relay.latest;
  if (latest === undefined) return;
  console.log(`${describeMeasurements(latest.simulatedTimeMs, latest.measurements)}  |  ${describeOutputs(latest.outputs)}`);
}, 1_000);

async function shutdown(exitCode: number): Promise<void> {
  clearInterval(status);
  await relay.stop();
  process.exit(exitCode);
}

onEnd(() => {
  console.log("reached the end of the CSV file");
  void shutdown(0);
});
process.on("SIGINT", () => void shutdown(0));
process.on("SIGTERM", () => void shutdown(0));
