// Entry script with RapidLib as the learning engine: startRapidLibRun loads
// the trained examples of both models (npm run train), then plugs the parts
// together in the steps below. Sends three layers to the configured output:
// spike events as they happen, each channel's outputs, and the whole group's,
// each battery by its configured id (batteryIds). Prints a status line once a second; failures are printed and the run
// carries on. Is handed its settings; loads the config only when run from the
// command line.
import { pathToFileURL } from "node:url";
import { defaultRecordingPath, recordFrames } from "./record.js";
import { loadConfig, type Config } from "./config.js";
import { SessionLogger } from "./logger.js";
import { describeSignalTime, startMeasurementStream, type ChannelSnapshot } from "./measurements/index.js";
import { OscSender } from "./osc/index.js";
import { createRapidLibModels } from "./rapidlib-models.js";
import { createSignalSource, parseRunOptions, type RunOptions } from "./run-options.js";

/** The log's name for each output, in the order logged: the group's, then each battery's, by the id it is sent with. */
const outputNames = (groupCount: number, ids: readonly number[], perBattery: number): string[] => [
  ...Array.from({ length: groupCount }, (_, k) => `group output ${k + 1}`),
  ...ids.flatMap((id) => Array.from({ length: perBattery }, (_, k) => `battery ${id} output ${k + 1}`)),
];

/**
 * The id each battery is sent with: the configured oscId of its board channel
 * (lilygoBatteryId). A channel whose board channel is unknown (the simulator,
 * a recording that does not name its columns) or not configured gets its
 * column number, 1 upwards. Throws if two batteries would share an id.
 */
export function batteryIds(
  channelCount: number,
  channelNames: readonly string[] | undefined,
  configured: readonly { lilygoBatteryId: string; oscId: number }[],
): number[] {
  const ids = Array.from(
    { length: channelCount },
    (_, channel) => configured.find((battery) => battery.lilygoBatteryId === channelNames?.[channel])?.oscId ?? channel + 1,
  );
  const twice = ids.find((id, index) => ids.indexOf(id) !== index);
  if (twice !== undefined) throw new Error(`two batteries would both be sent as ${twice}; give the recording's channels distinct oscIds in liveInput.channels`);
  return ids;
}

export type RapidLibRun = {
  /** Live mode: the port the boards are heard on (differs from the configured one only when that is 0). */
  liveInputPort?: number;
  /** Resolves when a replay reaches the end of its file, after everything is closed; never for sim or live. */
  finished: Promise<void>;
  stop(): Promise<void>;
};

/** Rejects, saying why, if the examples are missing or do not fit the settings, or live input cannot listen. */
export async function startRapidLibRun(
  options: RunOptions,
  config: Config,
  {
    print,
    sessionsDirectory,
    recordTo,
  }: {
    print: (line: string) => void;
    sessionsDirectory?: string;
    /** With live --record: where to save what is heard; default data/recordings/<start time>.csv. */
    recordTo?: string;
  },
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
  const { source, description, onEnd, onError, ready, boards, channelNames } = createSignalSource(
    options,
    config.readingIntervalMs,
    config.liveInput,
  );
  // Live --record: save what is heard to the same CSV npm run record writes (one program can hold the port).
  const recordPath = options.mode === "live" && options.record ? (recordTo ?? defaultRecordingPath()) : undefined;
  const recorder = boards && recordPath ? recordFrames(boards, channelNames ?? [], recordPath) : undefined;
  const { host, port } = config.output;
  const groupOutput = new OscSender({ address: config.output.address, length: config.outputCount }, port, host);
  // Each battery's id first, so a listener can route each battery.
  let ids: number[] | undefined;
  const batteryId = (channel: number, channelCount: number): number =>
    (ids ??= batteryIds(channelCount, channelNames, config.liveInput.channels))[channel] ?? channel + 1;
  const channelOutput = new OscSender({ address: config.output.channelAddress, length: 1 + config.channelOutputCount }, port, host);
  const spikeOutput = new OscSender({ address: config.output.spikeAddress, length: 3 }, port, host);
  onError(reportError);

  // Each log line: the group's inputs, then the group's outputs followed by every channel's (named in its first line).
  let logger: SessionLogger | undefined;
  let latestOutputs: { group: number[]; channels: number[][] } | undefined;
  let loggingFailed = false;

  // Step 1: the signal -> each channel's and the group's measurements.
  // Spike events are decided per frame, so they go out at once (layer 1).
  const measurer = models.createMeasurer();
  const stream = startMeasurementStream<ChannelSnapshot>({
    source,
    measurer: {
      measure(frame) {
        const snapshot = measurer.measure(frame);
        for (const { channel, strength, confidence } of snapshot.spikes) {
          spikeOutput.send([batteryId(channel, frame.channels.length), strength, confidence]).catch(reportError);
        }
        return snapshot;
      },
    },
    rateHz: config.sendRateHz,
    // Steps 2 and 3, sendRateHz times a second: the channel model on each
    // channel (layer 2) and the group model on the whole (layer 3), in-process.
    // Step 4: log, then send.
    send: async ({ group, perChannel, broken }, simulatedTimeMs) => {
      // A failure in one model or in logging is printed and skips only that part, so the rest still sounds.
      const attempt = <T>(work: () => T): T | undefined => {
        try {
          return work();
        } catch (error) {
          reportError(error as Error);
          return undefined;
        }
      };
      const groupOutputs = attempt(() => models.group.run(group));
      // A broken battery with "leaveOut" is not run or sent; the log marks its outputs -1.
      const leftOut = broken.map((isBroken) => isBroken && config.brokenBatteries === "leaveOut");
      const leftOutOutputs = new Array<number>(config.channelOutputCount).fill(-1);
      const channelOutputs = perChannel.map((inputs, channel) =>
        leftOut[channel] ? leftOutOutputs : attempt(() => models.channel.run(inputs)),
      );
      const sends: Promise<void>[] = [];
      if (groupOutputs !== undefined) sends.push(groupOutput.send(groupOutputs));
      channelOutputs.forEach((outputs, channel) => {
        if (outputs !== undefined && !leftOut[channel]) sends.push(channelOutput.send([batteryId(channel, perChannel.length), ...outputs]));
      });

      // The status line and the log need a complete set of outputs.
      const channels = channelOutputs.filter((outputs): outputs is number[] => outputs !== undefined);
      if (groupOutputs !== undefined && channels.length === channelOutputs.length) {
        latestOutputs = { group: groupOutputs, channels };
        if (!loggingFailed) {
          const logged = attempt(() => {
            logger ??= new SessionLogger({
              measurementNames: models.groupInputs.map((input) => input.name),
              outputNames: outputNames(
                config.outputCount,
                perChannel.map((_, channel) => batteryId(channel, perChannel.length)),
                config.channelOutputCount,
              ),
              ...(sessionsDirectory === undefined ? {} : { directory: sessionsDirectory }),
            });
            logger.log(simulatedTimeMs, group, [...groupOutputs, ...channels.flat()]);
            return true;
          });
          // Reported once; retrying every tick would flood the terminal.
          if (logged === undefined) {
            loggingFailed = true;
            print("ERROR: the session log could not be written; carrying on without it");
          }
        }
      }
      await Promise.all(sends);
    },
    onError: reportError,
  });

  // A live run that cannot hear the boards must stop, not run silently.
  try {
    await ready();
  } catch (error) {
    stream.stop();
    recorder?.close();
    await Promise.all([groupOutput.close(), channelOutput.close(), spikeOutput.close()]);
    throw error;
  }
  if (recordPath) print(`recording what is heard to ${recordPath}`);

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
    const channels = latestOutputs.channels
      .map((values, channel) => `${batteryId(channel, latestOutputs?.channels.length ?? 0)}: ${describe(values)}`)
      .join("  ");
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
      recorder?.close();
      if (recorder) print(`saved ${recorder.rows} rows to ${recordPath}`);
    })());
  const finished = new Promise<void>((resolve) =>
    onEnd(() => {
      print("reached the end of the CSV file");
      void stop().then(resolve);
    }),
  );
  return { finished, stop, ...(boards && { liveInputPort: boards.port }) };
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
