// Entry script with RapidLib as the learning engine: startRapidLibRun loads
// the trained lessons of both models (npm run train), then plugs the parts
// together in the steps below. Sends three layers to the configured output:
// each battery's health notes, composed from its model's controls (which
// also hear what the battery just played), and its movement and spike notes,
// played when its model's urge is above the floor; and the choir's values, glided over output.choirGlideMs; each battery by its configured id (batteryIds). Prints a status line once a second; failures are printed and the run
// carries on. Is handed its settings; loads the config only when run from the
// command line. The delta, when on and trained, blends into both models'
// outputs as strongly as it is active, and a battery pulled into a leader's
// delta drifts to it in the composer; without it the run is as before.
import { pathToFileURL } from "node:url";
import { defaultRecordingPath, recordFrames } from "./record.js";
import { loadConfig, type Config } from "./config.js";
import { SessionLogger } from "./logger.js";
import { Composer, VOICE_CONTROLS, healthOf, type VoiceControls } from "./composition.js";
import { channelInputs, smoothingWeight } from "./measurements/index.js";
import { NOTE_LENGTH, durationFor, movementFreeAtMs, movementNoteDue, noteMessage, spikeNoteWanted, toMidi } from "./notes.js";
import { describeSignalTime, startMeasurementStream } from "./measurements/index.js";
import { OscSender } from "./osc/index.js";
import { BATTERY_OUTPUTS, createRapidLibModels, type MeasuredFrame } from "./rapidlib-models.js";
import { createSignalSource, parseRunOptions, type RunOptions } from "./run-options.js";

/** The log's name for each output, in the order logged: the choir's, then each battery's by name, by the id it is sent with. */
const outputNames = (choirCount: number, ids: readonly number[]): string[] => [
  ...Array.from({ length: choirCount }, (_, k) => `choir output ${k + 1}`),
  ...ids.flatMap((id) => BATTERY_OUTPUTS.map(({ name }) => `battery ${id} ${name}`)),
];

/** A battery model's outputs by name (the composer's controls and the urges), each at rest if missing. */
const byName = (outputs: readonly number[] | undefined): VoiceControls & Record<string, number> =>
  Object.fromEntries(BATTERY_OUTPUTS.map(({ name, neutral }, i) => [name, outputs?.[i] ?? neutral])) as VoiceControls &
    Record<string, number>;

/**
 * The id each battery is sent with: the configured oscId of its board channel
 * (lilygoBatteryId). A channel whose board channel is unknown (the simulator,
 * a recording that does not name its columns) or not configured takes the
 * oscId configured at its position in the list; past the end of the list,
 * its column number. Throws if two batteries would share an id.
 */
export function batteryIds(
  channelCount: number,
  channelNames: readonly string[] | undefined,
  configured: readonly { lilygoBatteryId: string; oscId: number }[],
): number[] {
  const ids = Array.from(
    { length: channelCount },
    (_, channel) => configured.find((battery) => battery.lilygoBatteryId === channelNames?.[channel])?.oscId ??
      configured[channel]?.oscId ??
      channel + 1,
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

/** Rejects, saying why, if the lessons are missing or do not fit the settings, or live input cannot listen. */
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
  const files = config.lessons;
  for (const name of ["choir", "battery"] as const) {
    try {
      models[name].loadLessons(files[name]);
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
      throw new Error(`No ${name} lessons at ${files[name]}: run npm run train -- <plan.json> with ${name} lessons first`);
    }
  }
  // The delta is optional: without its lessons the main models play alone.
  const deltaFiles = { battery: files.deltaBattery, choir: files.deltaChoir };
  for (const name of ["battery", "choir"] as const) {
    if (models.delta === undefined) break;
    try {
      models.delta[name].loadLessons(deltaFiles[name]);
    } catch (error) {
      print(`the delta's ${name} lessons could not be loaded (${(error as Error).message}); the ${name} model plays without the delta`);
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
  // Every note: battery id, note, velocity, duration, resonance, cutoff, reverb (notes.ts).
  const noteSender = (address: string) => ({ address, sender: new OscSender({ address, length: NOTE_LENGTH }, port, host) });
  const healthOutput = noteSender(config.output.healthAddress);
  const stateOutput = { address: config.output.stateAddress, sender: new OscSender({ address: config.output.stateAddress, length: 6 }, port, host) };
  const movementOutput = noteSender(config.output.movementAddress);
  const spikeOutput = noteSender(config.output.spikeAddress);
  const senders = [groupOutput, stateOutput.sender, healthOutput.sender, movementOutput.sender, spikeOutput.sender];
  let ids: number[] | undefined;
  const batteryId = (channel: number, channelCount: number): number =>
    (ids ??= batteryIds(channelCount, channelNames, config.liveInput.channels))[channel] ?? channel + 1;
  onError(reportError);

  // The session log, for the archive: its first line names every value; then a line per tick (the
  // group's inputs, its outputs and every channel's) and a line per note sent.
  let logger: SessionLogger | undefined;
  let loggingFailed = false;
  const toLog = (write: (log: SessionLogger) => void, channelCount: number): void => {
    if (loggingFailed) return;
    try {
      logger ??= new SessionLogger({
        measurementNames: models.choirInputs.map((input) => input.name),
        outputNames: outputNames(
          config.outputCount,
          Array.from({ length: channelCount }, (_, channel) => batteryId(channel, channelCount)),
        ),
        ...(sessionsDirectory === undefined ? {} : { directory: sessionsDirectory }),
      });
      write(logger);
    } catch (error) {
      // Reported once; retrying every tick would flood the terminal.
      reportError(error as Error);
      loggingFailed = true;
      print("ERROR: the session log could not be written; carrying on without it");
    }
  };
  const sendNote = (
    { address, sender }: { address: string; sender: OscSender },
    values: number[],
    simulatedTimeMs: number,
    channelCount: number,
  ): Promise<void> => {
    toLog((log) => log.logMessage(simulatedTimeMs, address, values), channelCount);
    return sender.send(values);
  };
  let latestOutputs: { group: number[]; channels: number[][] } | undefined;
  let latestMv: readonly number[] = [];
  /** Per battery id: when it may play its next movement note; the spike waiting for its model to hear it. */
  const movementEndsAtMs = new Map<number, number>();
  const pendingSpikes = new Map<number, { channel: number; strength: number; atMs: number }>();
  let lastStateAtMs = -Infinity;
  let latestActivity: readonly number[] = [];
  // Health notes are composed: each battery's pattern in the shared key, on its own beats, shaped by its controls (composition.ts).
  const composer = new Composer({ ...config.composition, lowestNote: config.notes.lowestNote, highestNote: config.notes.highestNote }, 1);
  // What each battery has just played, heard by its model (played-notes.ts).
  const played = models.createPlayedNotes();
  const movementIndex = channelInputs(config.channelMeasurements).findIndex((input) => input.name === config.composition.movementInput);
  // The choir glides towards each new set of outputs (output.choirGlideMs, wall clock), so it does not flicker.
  let choir: number[] | undefined;
  let choirAtMs = 0;
  const glideChoir = (outputs: readonly number[], nowMs: number): number[] => {
    const weight = config.output.choirGlideMs > 0 ? smoothingWeight(nowMs - choirAtMs, config.output.choirGlideMs) : 1;
    choir = outputs.map((value, index) => (choir?.[index] ?? value) + weight * (value - (choir?.[index] ?? value)));
    choirAtMs = nowMs;
    return choir;
  };
  const startedAtMs = Date.now();
  // Music runs on the wall clock, so it keeps a playable pace whatever the replay speed.
  const musicMs = (): number => Date.now() - startedAtMs;
  /** Sends a note and remembers it as played; `accent`: a movement or spike note. */
  const playNote = (
    output: { address: string; sender: OscSender },
    id: number,
    note: number,
    durationMs: number,
    sound: VoiceControls,
    accent: boolean,
    simulatedTimeMs: number,
    count: number,
  ): Promise<void> => {
    played.played(id, musicMs(), note, sound.velocity, accent);
    return sendNote(output, noteMessage(id, note, durationMs, sound), simulatedTimeMs, count);
  };

  // Step 1: the signal -> each channel's and the group's measurements, and the delta in the river (delta.ts).
  // Spike events are decided per frame, so their notes go out at once (layer 1).
  const measurer = models.createMeasurer();
  const stream = startMeasurementStream<MeasuredFrame>({
    source,
    measurer: {
      measure(frame) {
        const snapshot = measurer.measure(frame);
        latestMv = frame.channels;
        latestActivity = frame.activity ?? [];
        const count = frame.channels.length;
        // A spike waits for the next tick, when the battery's model hears it and decides (its spike urge).
        for (const { channel, strength } of snapshot.spikes) {
          pendingSpikes.set(batteryId(channel, count), { channel, strength, atMs: frame.t });
        }
        return snapshot;
      },
    },
    rateHz: config.sendRateHz,
    // Steps 2 and 3, sendRateHz times a second: the channel model on each
    // channel (layer 2) and the group model on the whole (layer 3), in-process.
    // Step 4: log, then send: the choir every tick, each battery's notes every notes.everyMs.
    send: async ({ group, perChannel, broken, delta }, simulatedTimeMs) => {
      // A failure in one model is printed and skips only that part, so the rest still sounds.
      const attempt = <T>(work: () => T): T | undefined => {
        try {
          return work();
        } catch (error) {
          reportError(error as Error);
          return undefined;
        }
      };
      const count = perChannel.length;
      const nowMs = musicMs();
      const ids = perChannel.map((_, channel) => batteryId(channel, count));
      const modelOutputs = attempt(() => models.runChoir(group, delta?.group));
      const groupOutputs = modelOutputs === undefined ? undefined : glideChoir(modelOutputs, nowMs);
      // A broken battery with "leaveOut" is not run or sent; the log marks its outputs -1.
      const leftOut = broken.map((isBroken) => isBroken && config.brokenBatteries === "leaveOut");
      const leftOutOutputs = new Array<number>(BATTERY_OUTPUTS.length).fill(-1);
      // Each battery's model hears its measurements and what it has just played; the delta blends in as it is active.
      const batteryInputs = models.batteryInputsOf(perChannel, latestMv, ids, played, nowMs);
      const channelOutputs = batteryInputs.map((inputs, channel) =>
        leftOut[channel] ? leftOutOutputs : attempt(() => models.runBattery(inputs, delta?.battery[channel])),
      );
      const sends: Promise<void>[] = [];
      if (groupOutputs !== undefined) sends.push(groupOutput.send(groupOutputs.map(toMidi))); // 0-127, like everything RNBO gets
      // A battery pulled into a leader's delta is handed to the composer with its leader's id and how far it is pulled.
      const followsOf = (channel: number) => {
        const leader = delta?.leaderOf[channel];
        return leader === undefined ? {} : { follows: { id: ids[leader] ?? leader + 1, pull: delta?.pull[channel] ?? 0 } };
      };
      const playing = perChannel.flatMap((inputs, channel) =>
        leftOut[channel]
          ? []
          : [{ channel, id: ids[channel] ?? channel + 1, mv: latestMv[channel] ?? 0, movement: inputs[movementIndex] ?? 0, controls: byName(channelOutputs[channel]), ...followsOf(channel) }],
      );
      if (nowMs - lastStateAtMs >= config.output.stateEveryMs) {
        lastStateAtMs = nowMs;
        for (const { channel, id, mv, movement } of playing) {
          const { zone, position } = healthOf(mv, config.composition);
          sends.push(sendNote(stateOutput, [id, mv, zone, position, movement, latestActivity[channel] ?? 0], simulatedTimeMs, count));
        }
      }
      for (const note of composer.advance(nowMs, playing)) {
        const controls = playing.find((battery) => battery.id === note.id)?.controls ?? byName(undefined);
        sends.push(playNote(healthOutput, note.id, note.note, note.durationMs, { ...controls, ...note }, false, simulatedTimeMs, count));
      }
      // Movement and spike notes: when the urge is above the floor; at 0, nothing is sent.
      for (const { id, mv, controls } of playing) {
        const durationMs = durationFor(controls.duration, config.notes);
        const movementUrge = controls["movement urge"] ?? 0;
        if (movementNoteDue(movementUrge, nowMs, movementEndsAtMs.get(id) ?? -Infinity, config.notes.urgeFloor)) {
          movementEndsAtMs.set(id, movementFreeAtMs(nowMs, durationMs, config.notes));
          const note = composer.inKey(mv, movementUrge);
          sends.push(playNote(movementOutput, id, note, durationMs, { ...controls, velocity: movementUrge }, true, simulatedTimeMs, count));
        }
        const spike = pendingSpikes.get(id);
        const spikeUrge = controls["spike urge"] ?? 0;
        if (spike !== undefined && spikeNoteWanted(spikeUrge, config.notes.urgeFloor)) {
          const note = composer.inKey(mv, spike.strength);
          sends.push(playNote(spikeOutput, id, note, durationMs, { ...controls, velocity: spikeUrge }, true, spike.atMs, count));
        }
      }
      pendingSpikes.clear();

      // The status line and the log need a complete set of outputs.
      const channels = channelOutputs.filter((outputs): outputs is number[] => outputs !== undefined);
      if (groupOutputs !== undefined && channels.length === channelOutputs.length) {
        latestOutputs = { group: groupOutputs, channels };
        toLog((log) => log.log(simulatedTimeMs, group, [...groupOutputs, ...channels.flat()]), count);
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
    await Promise.all(senders.map((sender) => sender.close()));
    throw error;
  }
  if (recordPath) print(`recording what is heard to ${recordPath}`);

  print(description);
  print(
    `RapidLib: ${models.battery.lessonCount} battery lessons (${files.battery}), ` +
      `${models.choir.lessonCount} choir lessons (${files.choir}); ${config.sendRateHz} times a second`,
  );
  print(
    `output to ${host}:${port}: ${config.output.spikeAddress}, ` +
      `${config.output.healthAddress} and ${config.output.movementAddress} <${NOTE_LENGTH}-number note>, ${config.output.address} <${config.outputCount} numbers>`,
  );
  print(`logging each run to ${sessionsDirectory ?? "data/sessions/"}. Ctrl-C to stop.`);

  const describe = (values: readonly number[]): string => values.map((value) => value.toFixed(2)).join(" ");
  const status = setInterval(() => {
    const latest = stream.latest;
    if (latest === undefined || latestOutputs === undefined) return;
    const channels = latestOutputs.channels
      .map((values, channel) => `${batteryId(channel, latestOutputs?.channels.length ?? 0)}: ${describe(values)}`)
      .join("  ");
    print(`${describeSignalTime(latest.simulatedTimeMs)}  choir ${describe(latestOutputs.group)}  |  ${channels}`);
  }, 1_000);

  // Safe to call more than once (a replay ending as Ctrl-C is pressed).
  let stopping: Promise<void> | undefined;
  const stop = (): Promise<void> =>
    (stopping ??= (async () => {
      clearInterval(status);
      stream.stop();
      await Promise.all(senders.map((sender) => sender.close()));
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
    // Bad flags, settings or lessons stop the program before anything starts.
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
