// Prototype A entry script: runs the simulator or a CSV replay through the
// feature extractor and sends the six features to Wekinator (/wek/inputs on
// 127.0.0.1:6448) 20 times a second, printing them once a second.
// Receiving Wekinator's predictions is not this script's job.
import { WEKINATOR_IN_PORT, OSC_HOST } from "./constants.js";
import { DEFAULT_SEND_RATE_HZ, describeFeatures, startFeatureStream } from "./feature-stream.js";
import { OscSender, WEKINATOR_INPUTS } from "./osc/index.js";
import { createSignalSource, parseRunOptions, type RunOptions } from "./run-options.js";

function readOptions(): RunOptions {
  try {
    return parseRunOptions(process.argv.slice(2));
  } catch (error) {
    console.error((error as Error).message);
    process.exit(2);
  }
}

const options = readOptions();
const { source, description, onEnd } = createSignalSource(options);
const wekinator = new OscSender(WEKINATOR_INPUTS, WEKINATOR_IN_PORT, OSC_HOST);
const stream = startFeatureStream({ source, send: (features) => wekinator.send(features) });

console.log(`${description}`);
console.log(
  `sending /wek/inputs to ${OSC_HOST}:${WEKINATOR_IN_PORT} ${DEFAULT_SEND_RATE_HZ} times a second. Ctrl-C to stop.`,
);

const status = setInterval(() => {
  const latest = stream.latest;
  if (latest !== undefined) console.log(describeFeatures(latest.simulatedTimeMs, latest.features));
}, 1_000);

async function shutdown(exitCode: number): Promise<void> {
  clearInterval(status);
  stream.stop();
  await wekinator.close();
  process.exit(exitCode);
}

onEnd(() => {
  console.log("reached the end of the CSV file");
  void shutdown(0);
});
process.on("SIGINT", () => void shutdown(0));
process.on("SIGTERM", () => void shutdown(0));
