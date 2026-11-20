// Entry script with RapidLib as the learning engine: startRapidLibRun loads
// the trained examples of both models (npm run train), then plugs the parts
// together in the steps below. Sends three layers to the configured output:
// spike events as they happen, each channel's outputs, and the whole group's.
// Prints a status line once a second; failures are printed and the run
// carries on. Is handed its settings; loads the config only when run from the
// command line.
import { pathToFileURL } from "node:url";
import { loadConfig, type Config } from "./config.js";
import { SessionLogger } from "./logger.js";
import { describeSignalTime, startMeasurementStream, type ChannelSnapshot } from "./measurements/index.js";
import { OscSender } from "./osc/index.js";
import { createRapidLibModels } from "./rapidlib-models.js";
import { createSignalSource, parseRunOptions, type RunOptions } from "./run-options.js";

export type RapidLibRun = {
  /** Resolves when a replay reaches the end of its file, after everything is closed; never for sim or live. */
  finished: Promise<void>;
  stop(): Promise<void>;
};

/** Rejects, saying why, if the examples are missing or do not fit the settings, or live input cannot listen. */
export async function startRapidLibRun(
  options: RunOptions,
  config: Config,
  { print, sessionsDirectory }: { print: (line: string) => void; sessionsDirectory?: string },
): Promise<RapidLibRun> {
  const models = createRapidLibModels(config);
  const files = { group: config.rapidlib.groupExamplesFile, channel: config.rapidlib.channelExamplesFile };
  for (const name of ["group", "channel"] as const) {
    try {
      models[name].loadExamples(files[name]);
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
      throw new Error(`No ${name} examples at ${files[name]}: run npm run train -- <plan.json> with ${name} examples first`);
    }
  }

  const reportError = (error: Error): void => print(`ERROR: ${error.message}`);
  const { source, description, onEnd, onError, ready } = createSignalSource(options, config.readingIntervalMs, config.liveInput);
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
        ...(sessionsDirectory === undefined ? {} : { directory: sessionsDirectory }),
      });
      logger.log(simulatedTimeMs, group, [...outputs.group, ...outputs.channels.flat()]);
      await Promise.all([
        groupOutput.send(outputs.group),
        ...outputs.channels.map((channelOutputs, channel) => channelOutput.send([channel + 1, ...channelOutputs])),
      ]);
    },
    onError: reportError,
  });

  // A live run that cannot hear the boards must stop, not run silently.
  try {
    await ready();
  } catch (error) {
    stream.stop();
    await Promise.all([groupOutput.close(), channelOutput.close(), spikeOutput.close()]);
    throw error;
  }

  print(description);
  print(
    `RapidLib: ${models.channel.exampleCount} channel examples (${files.channel}), ` +
      `${models.group.exampleCount} group examples (${files.group}); ${config.sendRateHz} times a second`,
  );
  print(
    `output to ${host}:${port}: ${config.output.spikeAddress} <channel> <strength> <confidence>, ` +
      `${config.output.channelAddress} <channel> <${config.channelOutputCount} numbers>, ${config.output.address} <${config.outputCount} numbers>`,
  );
  print(`logging each run to ${sessionsDirectory ?? "data/sessions/"}. Ctrl-C to stop.`);

  const describe = (values: readonly number[]): string => values.map((value) => value.toFixed(2)).join(" ");
  const status = setInterval(() => {
    const latest = stream.latest;
    if (latest === undefined || latestOutputs === undefined) return;
    const channels = latestOutputs.channels.map((values, channel) => `${channel + 1}: ${describe(values)}`).join("  ");
    print(`${describeSignalTime(latest.simulatedTimeMs)}  group ${describe(latestOutputs.group)}  |  ${channels}`);
  }, 1_000);

  // Safe to call more than once (a replay ending as Ctrl-C is pressed).
  let stopping: Promise<void> | undefined;
  const stop = (): Promise<void> =>
    (stopping ??= (async () => {
      clearInterval(status);
      stream.stop();
      await Promise.all([groupOutput.close(), channelOutput.close(), spikeOutput.close()]);
      logger?.close();
    })());
  const finished = new Promise<void>((resolve) =>
    onEnd(() => {
      print("reached the end of the CSV file");
      void stop().then(resolve);
    }),
  );
  return { finished, stop };
}

async function main(): Promise<void> {
  let run: RapidLibRun;
  try {
    // Bad flags, settings or examples stop the program before anything starts.
    run = await startRapidLibRun(parseRunOptions(process.argv.slice(2)), await loadConfig(), {
      print: (line) => console.log(line),
    });
  } catch (error) {
    console.error((error as Error).message);
    process.exit(2);
  }
  const shutdown = (): void => void run.stop().then(() => process.exit(0));
  void run.finished.then(() => process.exit(0));
  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) await main();
