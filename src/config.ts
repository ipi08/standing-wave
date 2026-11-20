// The engine's configuration: the settings themselves (SETTINGS below; edit
// them to measure a different electrical source), their shape (Config),
// loadConfig, which hands them out checked and could later read an API or a
// settings page instead, and checkConfig, which names any unusable setting.
// Only entry scripts call loadConfig; everything else is handed values.
import {
  channelInputs,
  checkMeasurement,
  groupInputs,
  type LargeEventSettings,
  type Measurement,
  type SpikeSettings,
} from "./measurements/index.js";
import { checkPort } from "./osc/index.js";
import { HOUR, MAX_CHANNELS, MINUTE, SECOND } from "./signal/types.js";

export type Config = {
  /** Signal time between readings from the simulator and in mock recordings. A replayed file keeps its own rate. */
  readingIntervalMs: number;
  /** What is measured, one number each, in this order. */
  measurements: readonly Measurement[];
  /** How many times a second the latest measurements are sent on (Wekinator only answers when they arrive). */
  sendRateHz: number;
  /**
   * What each channel (battery) is measured by, on its own and against the
   * others, for RapidLib's per-channel and whole-group models. `measurements`
   * above is what Wekinator is fed.
   */
  channelMeasurements: readonly Measurement[];
  /** Our own spike detection, and how it is paired with the boards' spikes. */
  spikes: SpikeSettings;
  /** How many numbers the learning engine sends back for the whole group (Wekinator: all it sends). */
  outputCount: number;
  /** How many numbers RapidLib's per-channel model gives for each channel. */
  channelOutputCount: number;
  oscHost: string;
  /**
   * The live sensor boards (LilyGo). Each channel has its own address, and
   * its board broadcasts <address>/mv, /act and /spike over OSC, about 5 a
   * second. `channels` lists them in channel order (ch1, ch2, ...).
   * `ignore` lists other kinds of message the boards send that are not
   * readings, dropped silently (any other unknown message is reported).
   * `quietChannels`: what a battery that is not sending reads (never heard
   * from, or silent for 5 s): "fillIn" = the others' average if never heard,
   * else its last value; "zero" = 0 mV, so a broken battery shows as one.
   */
  liveInput: {
    host: string;
    port: number;
    channels: readonly string[];
    ignore: readonly string[];
    quietChannels: "fillIn" | "zero";
  };
  wekinator: { inputPort: number; outputPort: number };
  /** Where `npm run train` saves RapidLib's examples for each model and run-rapidlib.ts loads them. */
  rapidlib: { groupExamplesFile: string; channelExamplesFile: string };
  /**
   * Where the learning engine's outputs (outputCount floats, 0-1) are sent, for
   * whatever listens there. A broadcast host (e.g. 255.255.255.255) reaches
   * every listener on the network; 127.0.0.1 only this machine. `address`
   * carries the whole group's outputs; RapidLib also sends each channel's
   * on `channelAddress` (channel number from 1, then its outputs) and each
   * spike on `spikeAddress` (channel number, strength 0-1, confidence 0-1).
   */
  output: {
    host: string;
    port: number;
    address: string;
    channelAddress: string;
    spikeAddress: string;
  };
};

// ---- SETTINGS -------------------------------------------------------------------
// Units throughout: `Ms` = milliseconds of signal time (which `--speed`
// compresses), `Mv` = millivolts. Values are first guesses for moss, to be
// tuned on real recordings.

/**
 * Large depolarisations in moss: a ~6 h rise to ~+30 mV, a fast fall to
 * ~-31 mV, ~3 h recovery, about every 18 h. Used by two measurements below.
 */
const MOSS_LARGE_EVENTS: LargeEventSettings = {
  baselineMemoryMs: 24 * HOUR,
  onsetMv: 10,
  turningPointMv: 5,
  peakMv: 30,
  riseMs: 6.2 * HOUR,
  fallMs: 1.3 * HOUR,
  refractoryMs: 2.8 * HOUR,
  abandonRiseAfter: 3,
};

/** Every scaled measurement is stretched against its range over the last half day. */
const SCALE_OVER_MS = 12 * HOUR;

const SETTINGS: Config = {
  /** 50 ms = 20 readings per second of signal time. */
  readingIntervalMs: 50,

  /**
   * Each entry's `type` picks the calculation (see Measurement in
   * measurements/types.ts for what each type gives), `everyMs` how often it
   * listens (0 = every reading), and `scale` whether it is stretched to 0-1.
   * Add, remove or reorder entries freely; whatever receives the numbers
   * (e.g. a Wekinator project) must then expect the new count and order.
   */
  measurements: [
    // Height above baseline; hours to a day.
    {
      type: "aboveBaseline",
      everyMs: SECOND,
      ...MOSS_LARGE_EVENTS,
      scale: { overMs: SCALE_OVER_MS, minimumRange: 0.5 },
    },
    // Rising or falling; minutes.
    {
      type: "change",
      everyMs: SECOND,
      shortMemoryMs: 5 * MINUTE,
      longMemoryMs: 20 * MINUTE,
      scale: { overMs: SCALE_OVER_MS, minimumRange: 0.1 },
    },
    // Fluctuation; about five minutes.
    {
      type: "spread",
      everyMs: SECOND,
      memoryMs: 5 * MINUTE,
      scale: { overMs: SCALE_OVER_MS, minimumRange: 0.02 },
    },
    // Spikes on the once-a-second view; about ten minutes.
    {
      type: "crossings",
      everyMs: SECOND,
      thresholdMemoryMs: 30 * MINUTE,
      windowMs: 10 * MINUTE,
      scale: { overMs: SCALE_OVER_MS, minimumRange: 0.5 / 60 },
    },
    // Which way activity travels across the electrodes; hours.
    {
      type: "lag",
      everyMs: SECOND,
      bucketMs: MINUTE,
      windowMs: 6 * HOUR,
      maxLagMs: 90 * MINUTE,
      minSimilarity: 0.5,
      scale: { overMs: SCALE_OVER_MS, minimumRange: 0.1 },
    },
    // How far through a large depolarisation; about ten hours. Already 0-1.
    { type: "eventPhase", everyMs: SECOND, ...MOSS_LARGE_EVENTS },
    // Sub-second spikes, on every reading; seconds. Needs fast readings.
    {
      type: "crossings",
      everyMs: 0,
      thresholdMemoryMs: 10 * SECOND,
      windowMs: 10 * SECOND,
      scale: { overMs: SCALE_OVER_MS, minimumRange: 0.2 },
    },
  ],

  /**
   * Per battery, on short timescales (seconds to half an hour) so they settle
   * within a recording session; first guesses for the ~550 mV battery signal.
   * Each is also compared with the other batteries, so the learning engine
   * hears a battery against its own past and against the rest.
   */
  channelMeasurements: [
    // How stirred up it is right now; about half a minute.
    {
      name: "stirred up now",
      type: "spread",
      everyMs: 0,
      memoryMs: 30 * SECOND,
      scale: { overMs: 10 * MINUTE, minimumRange: 0.1 },
    },
    // How restless it has been lately; about five minutes.
    {
      name: "restless lately",
      type: "spread",
      everyMs: SECOND,
      memoryMs: 5 * MINUTE,
      scale: { overMs: 30 * MINUTE, minimumRange: 0.1 },
    },
    // Drifting up or down: the last half minute against the last five.
    // 0 = falling, 0.5 = steady, 1 = rising.
    {
      name: "drifting",
      type: "change",
      everyMs: SECOND,
      shortMemoryMs: 30 * SECOND,
      longMemoryMs: 5 * MINUTE,
      scale: { overMs: 30 * MINUTE, minimumRange: 5 },
    },
    // Runs: small jumps (too small to be spikes) coming in quick succession;
    // the last ten seconds. With the one below, a run stands out from the
    // same number of jumps spread over a minute.
    {
      name: "runs",
      type: "crossings",
      everyMs: 0,
      thresholdMemoryMs: 30 * SECOND,
      windowMs: 10 * SECOND,
      scale: { overMs: 10 * MINUTE, minimumRange: 0.1 },
    },
    // How often it jumps up; the last minute.
    {
      name: "jumps per minute",
      type: "crossings",
      everyMs: 0,
      thresholdMemoryMs: MINUTE,
      windowMs: MINUTE,
      scale: { overMs: 10 * MINUTE, minimumRange: 0.05 },
    },
  ],
  spikes: {
    thresholdMemoryMs: 30 * SECOND,
    // On the first 5-board recording, 3 found nothing; 2.5 found 3 spikes,
    // 2 of them also reported by the boards (which reported 24). Stricter than
    // the boards, so a confirmed spike means something; tune on longer recordings.
    deviations: 2.5,
    // Strength 0-1 grows with the jump's size, reaching 1 at this many
    // standard deviations. On the first 5-board recording the boards' spikes
    // then spread over ~0.05-0.75, mostly 0.2-0.7 (at 8 they all sat below 0.4).
    fullStrengthDeviations: 4,
    confirmWithinMs: SECOND,
    unconfirmedConfidence: 0.5,
    fadeMs: 10 * SECOND,
  },

  sendRateHz: 20,
  outputCount: 6,
  channelOutputCount: 3,

  /** Everything runs on one machine; OSC never leaves localhost. */
  oscHost: "127.0.0.1",
  /** The boards are on the network, so their readings are accepted from any address. */
  liveInput: {
    host: "0.0.0.0",
    port: 9000,
    // Add a line per channel as boards are added; the order is ch1, ch2, ...
    channels: [
      "/sw/001",
      "/sw/001a",
      "/sw/001b",
      "/sw/002a",
      "/sw/002b",
      "/sw/003a",
      "/sw/003b",
      "/sw/004a",
      "/sw/004b",
      "/sw/005a",
      "/sw/005b",
      "/sw/005c",
      "/sw/005d",
    ],
    // /<board>/scene switches the board's screen view; it is not a reading.
    ignore: ["scene"],
    // "fillIn" keeps the sound going past a missing battery; "zero" shows it
    // as 0 mV (useful when debugging; expect a large jump in its measurements).
    quietChannels: "fillIn",
  },
  wekinator: { inputPort: 6448, outputPort: 12000 },
  rapidlib: {
    groupExamplesFile: "data/training/rapidlib/group-examples.json",
    channelExamplesFile: "data/training/rapidlib/channel-examples.json",
  },
  /** Broadcast on the Wi-Fi while the listener is on another machine; 127.0.0.1 once both run on one. */
  output: {
    host: "255.255.255.255",
    port: 7400,
    address: "/moss/outputs",
    channelAddress: "/moss/battery",
    spikeAddress: "/moss/spike",
  },
};

/** Hands out the configuration, checked; rejects, naming the setting, if it cannot work. */
export async function loadConfig(): Promise<Config> {
  checkConfig(SETTINGS);
  return SETTINGS;
}

export function checkConfig(config: Config): void {
  const requirePositive = (name: string, value: number): void => {
    if (!(value > 0 && Number.isFinite(value)))
      throw new RangeError(`${name} must be a positive number, got ${value}`);
  };
  requirePositive("readingIntervalMs", config.readingIntervalMs);
  requirePositive("sendRateHz", config.sendRateHz);
  if (!(Number.isInteger(config.outputCount) && config.outputCount > 0)) {
    throw new RangeError(
      `outputCount must be a whole number above 0, got ${config.outputCount}`,
    );
  }
  if (config.measurements.length === 0)
    throw new RangeError("measurements is empty");
  config.measurements.forEach((measurement, index) =>
    checkMeasurement(measurement, `measurements[${index}]`),
  );
  if (
    !(Number.isInteger(config.channelOutputCount) && config.channelOutputCount > 0)
  ) {
    throw new RangeError(
      `channelOutputCount must be a whole number above 0, got ${config.channelOutputCount}`,
    );
  }
  if (config.channelMeasurements.length === 0)
    throw new RangeError("channelMeasurements is empty");
  config.channelMeasurements.forEach((measurement, index) => {
    checkMeasurement(measurement, `channelMeasurements[${index}]`);
    // Training plans set inputs by name, so a name must say which one.
    const { name } = measurement;
    if (name !== undefined && config.channelMeasurements.findIndex((other) => other.name === name) !== index)
      throw new RangeError(`channelMeasurements[${index}].name "${name}" is already used`);
  });
  // The program adds inputs of its own ("board activity", "<name> vs others", ...); none may share a name.
  for (const inputs of [channelInputs(config.channelMeasurements), groupInputs(config.channelMeasurements)]) {
    const names = inputs.map((input) => input.name);
    const twice = names.find((name, index) => names.indexOf(name) !== index);
    if (twice !== undefined)
      throw new RangeError(
        `channelMeasurements: the input name "${twice}" would appear twice; rename that channel measurement`,
      );
  }
  const { unconfirmedConfidence, ...spikeAmounts } = config.spikes;
  for (const [name, value] of Object.entries(spikeAmounts))
    requirePositive(`spikes.${name}`, value);
  if (!(unconfirmedConfidence >= 0 && unconfirmedConfidence <= 1))
    throw new RangeError(
      `spikes.unconfirmedConfidence must be between 0 and 1, got ${unconfirmedConfidence}`,
    );
  checkLiveChannels(config.liveInput.channels);
  const { quietChannels } = config.liveInput;
  if (quietChannels !== "fillIn" && quietChannels !== "zero")
    throw new RangeError(
      `liveInput.quietChannels must be "fillIn" or "zero", got "${String(quietChannels)}"`,
    );
  for (const [name, path] of Object.entries(config.rapidlib))
    if (path.trim() === "")
      throw new RangeError(`rapidlib.${name} must be a path`);
  for (const name of ["address", "channelAddress", "spikeAddress"] as const) {
    if (!config.output[name].startsWith("/"))
      throw new RangeError(
        `output.${name} must start with "/", got "${config.output[name]}"`,
      );
  }
  const ports: [string, number][] = [
    ["liveInput.port", config.liveInput.port],
    ["output.port", config.output.port],
    ["wekinator.inputPort", config.wekinator.inputPort],
    ["wekinator.outputPort", config.wekinator.outputPort],
  ];
  ports.forEach(([name, port], index) => {
    checkPort(port);
    const other = ports
      .slice(index + 1)
      .find(([, otherPort]) => otherPort === port);
    if (other !== undefined)
      throw new RangeError(
        `${name} and ${other[0]} are both ${port}; each needs its own port`,
      );
  });
}

function checkLiveChannels(channels: readonly string[]): void {
  if (channels.length === 0)
    throw new RangeError("liveInput.channels is empty");
  if (channels.length > MAX_CHANNELS) {
    throw new RangeError(
      `liveInput.channels has ${channels.length} channels; at most ${MAX_CHANNELS}`,
    );
  }
  channels.forEach((address, index) => {
    if (!address.startsWith("/"))
      throw new RangeError(
        `liveInput.channels[${index}] must start with "/", got "${address}"`,
      );
    if (channels.indexOf(address) !== index)
      throw new RangeError(`liveInput.channels lists ${address} twice`);
  });
}
