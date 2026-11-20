// Entry script with RapidLib as the learning engine: loads the config and the
// trained examples of both models (npm run train), then plugs the parts
// together in the steps below. Sends three layers to the configured output:
// spike events as they happen, each channel's outputs, and the whole group's.
// Prints a status line once a second. Failures are printed and the run carries on.
import { loadConfig, type Config } from "./config.js";
import type { ChannelSnapshot } from "./measurements/index.js";
import { SessionLogger } from "./logger.js";
import { describeSignalTime, startMeasurementStream } from "./measurements/index.js";
import { OscSender } from "./osc/index.js";
import { createRapidLibModels } from "./rapidlib-models.js";
import { createSignalSource, parseRunOptions, type RunOptions } from "./run-options.js";

type Models = ReturnType<typeof createRapidLibModels>;

/** Bad flags, settings or examples stop the program before anything starts. */
async function readStartUp(): Promise<{ options: RunOptions; config: Config; models: Models }> {
  try {
    const options = parseRunOptions(process.argv.slice(2));
    const config = await loadConfig();
    const models = createRapidLibModels(config);
    const files = { group: config.rapidlib.groupExamplesFile, channel: config.rapidlib.channelExamplesFile };
    for (const name of ["group", "channel"] as const) {
      try {
        models[name].loadExamples(files[name]);
      } catch (error) {
        const missing = (error as NodeJS.ErrnoException).code === "ENOENT";
        if (!missing) throw error;
        throw new Error(`No ${name} examples at ${files[name]}: run npm run train -- <plan.json> with ${name} examples first`);
      }
    }
    return { options, config, models };
  } catch (error) {
    console.error((error as Error).message);
    process.exit(2);
  }
}

const reportError = (error: Error): void => console.error(`ERROR: ${error.message}`);

const { options, config, models } = await readStartUp();
const { source, description, onEnd, onError } = createSignalSource(options, config.readingIntervalMs, config.liveInput);
const { host, port } = config.output;
const groupOutput = new OscSender({ address: config.output.address, length: config.outputCount }, port, host);
// Channel number (from 1) first, so a listener can route each battery.
const channelOutput = new OscSender({ address: config.output.channelAddress, length: 1 + config.channelOutputCount }, port, host);
const spikeOutput = new OscSender({ address: config.output.spikeAddress, length: 3 }, port, host);
onError(reportError);

// Each log line: the group's inputs, then the group's outputs followed by every channel's.
let logger: SessionLogger | undefined;
let latestOutputs: { group: number[]; channels: number[][] } | undefined;

// Step 1: the signal -> each channel's and the group's measurements.
// Spike events are decided per frame, so they go out at once (layer 1).
const measurer = models.createMeasurer();
const stream = startMeasurementStream<ChannelSnapshot>({
  source,
  measurer: {
    measure(frame) {
      const snapshot = measurer.measure(frame);
      for (const { channel, strength, confidence } of snapshot.spikes) {
        spikeOutput.send([channel + 1, strength, confidence]).catch(reportError);
      }
      return snapshot;
    },
  },
  rateHz: config.sendRateHz,
  // Steps 2 and 3, sendRateHz times a second: the channel model on each
  // channel (layer 2) and the group model on the whole (layer 3), in-process.
  // Step 4: log, then send.
  send: async ({ group, perChannel }, simulatedTimeMs) => {
    const outputs = { group: models.group.run(group), channels: perChannel.map((inputs) => models.channel.run(inputs)) };
    latestOutputs = outputs;
    logger ??= new SessionLogger({
      measurementCount: group.length,
      outputCount: config.outputCount + perChannel.length * config.channelOutputCount,
    });
    logger.log(simulatedTimeMs, group, [...outputs.group, ...outputs.channels.flat()]);
    await Promise.all([
      groupOutput.send(outputs.group),
      ...outputs.channels.map((channelOutputs, channel) => channelOutput.send([channel + 1, ...channelOutputs])),
    ]);
  },
  onError: reportError,
});

console.log(description);
console.log(
  `RapidLib: ${models.channel.exampleCount} channel examples (${config.rapidlib.channelExamplesFile}), ` +
    `${models.group.exampleCount} group examples (${config.rapidlib.groupExamplesFile}); ${config.sendRateHz} times a second`,
);
console.log(
  `output to ${host}:${port}: ${config.output.spikeAddress} <channel> <strength> <confidence>, ` +
    `${config.output.channelAddress} <channel> <${config.channelOutputCount} numbers>, ${config.output.address} <${config.outputCount} numbers>`,
);
console.log("logging each run to data/sessions/. Ctrl-C to stop.");

const describe = (values: readonly number[]): string => values.map((value) => value.toFixed(2)).join(" ");
const status = setInterval(() => {
  const latest = stream.latest;
  if (latest === undefined || latestOutputs === undefined) return;
  const channels = latestOutputs.channels.map((values, channel) => `${channel + 1}: ${describe(values)}`).join("  ");
  console.log(`${describeSignalTime(latest.simulatedTimeMs)}  group ${describe(latestOutputs.group)}  |  ${channels}`);
}, 1_000);

async function shutdown(exitCode: number): Promise<void> {
  clearInterval(status);
  stream.stop();
  await Promise.all([groupOutput.close(), channelOutput.close(), spikeOutput.close()]);
  logger?.close();
  process.exit(exitCode);
}

onEnd(() => {
  console.log("reached the end of the CSV file");
  void shutdown(0);
});
process.on("SIGINT", () => void shutdown(0));
process.on("SIGTERM", () => void shutdown(0));
