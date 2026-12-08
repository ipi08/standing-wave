// The engine's configuration: the settings themselves (SETTINGS below; edit
// them to measure a different electrical source), their shape (Config),
// loadConfig, which hands them out checked and could later read an API or a
// settings page instead, and checkConfig, which names any unusable setting.
// Only entry scripts call loadConfig; everything else is handed values.
import {
  channelInputs,
  checkMeasurement,
  groupInputs,
  type Measurement,
  type SpikeSettings,
} from "./measurements/index.js";
import type { CompositionSettings } from "./composition.js";
import type { NoteSettings } from "./notes.js";
import { PLAYED_INPUTS, type PlayedNotesSettings } from "./played-notes.js";
import type { DeltaSettings } from "./delta.js";
import { checkPort } from "./osc/index.js";
import { HOUR, MAX_CHANNELS, MINUTE, SECOND } from "./signal/types.js";

export type Config = {
  /** Signal time between readings from the simulator and in mock recordings. A replayed file keeps its own rate. */
  readingIntervalMs: number;
  /** How many times a second the models run and their outputs are sent. */
  sendRateHz: number;
  /**
   * What each channel (battery) is measured by, on its own and against the
   * others, for RapidLib's per-channel and whole-group models.
   */
  channelMeasurements: readonly Measurement[];
  /**
   * Measured on every battery like channelMeasurements, but heard only by the
   * group model (the choir), as each one's average across batteries and how
   * far they differ: slow things the choir follows and the batteries' voices
   * do not.
   */
  choirMeasurements: readonly Measurement[];
  /** Our own spike detection, and how it is paired with the boards' spikes. */
  spikes: SpikeSettings;
  /**
   * How many numbers the group model gives for the whole sculpture. What each
   * number means is set by the training lessons, not by code: see
   * `outputMeanings` in data/training/rapidlib/situations-plan.json.
   */
  outputCount: number;
  /**
   * A broken battery (sending nothing: never heard from, or silent for 5 s;
   * a calm battery still sends): "fillIn" = it reads the working batteries'
   * average and counts like any other; "leaveOut" = it sends nothing on and
   * is left out of the group and of every comparison.
   */
  brokenBatteries: "fillIn" | "leaveOut";
  /**
   * The delta in the river (delta.ts): a battery straying from the others far
   * beyond its own usual leads; batteries close to it in voltage and moving
   * its way are pulled in and join it, or are captured as it passes them;
   * deltas wash away, faster when the batteries all move strongly together.
   * An optional layer: its own two models (lessons.deltaBattery, deltaChoir)
   * hear only the delta's numbers and are blended into the main models'
   * outputs as strongly as it is active, and the composer draws followers to
   * their leader. Leave it out to switch the delta off; the main models and
   * their lessons are the same either way.
   */
  delta?: DeltaSettings;
  /**
   * The live sensor boards (LilyGo). Each channel (battery) has its own
   * address, `lilygoBatteryId`, and its board broadcasts <address>/mv, /act
   * and /spike over OSC, about 5 a second. `oscId` is the number the battery
   * is sent with in every output message (/battery, /spike). `channels` is
   * in channel order (ch1, ch2, ... in recordings). `ignore` lists other
   * kinds of message the boards send that are not readings, dropped silently
   * (any other unknown message is reported).
   */
  liveInput: {
    host: string;
    port: number;
    channels: readonly { lilygoBatteryId: string; oscId: number }[];
    ignore: readonly string[];
  };
  /** Where `npm run train` saves each model's lessons (the choir's, the battery voices', and the delta's two) and run-rapidlib.ts loads them. */
  lessons: { choir: string; battery: string; deltaChoir: string; deltaBattery: string };
  /**
   * Where everything is sent, for whatever listens there. A broadcast host
   * (e.g. 255.255.255.255) reaches every listener on the network; 127.0.0.1
   * only this machine. `address`: the choir (the group model's outputCount
   * values, 0-127). `healthAddress`, `movementAddress`: each battery's notes;
   * `spikeAddress`: a note per spike. Every note is 7 numbers: battery id
   * (`oscId`), note, velocity, duration ms, resonance, cutoff, reverb (see
   * notes.ts).
   */
  output: {
    host: string;
    port: number;
    address: string;
    /** The choir glides to each new set of values over roughly this long (wall-clock ms), so it moves like a choir rather than flickering; 0 = sent as the model gives them. */
    choirGlideMs: number;
    /** Each battery's state as plain numbers, every stateEveryMs: id, mV, zone (0 dying, 1 healthy, 2 dense, 3 drowned), position in the zone 0-1, movement 0-1, board activity 0-1. */
    stateAddress: string;
    stateEveryMs: number;
    healthAddress: string;
    movementAddress: string;
    spikeAddress: string;
  };
  /**
   * How the health notes are composed (composition.ts): health zones, the
   * tempo range per zone, and the ranges the battery model's controls move
   * within (steps changed per bar, key changes per minute, note length in
   * steps). `movementInput`: the battery input reported as its movement in
   * /battery/state (a name from channelInputs, e.g. "stirred up now"). The
   * note range is `notes`'.
   */
  composition: Omit<CompositionSettings, "lowestNote" | "highestNote"> & {
    movementInput: string;
  };
  /**
   * Notes (notes.ts): the note range, the urge floor (a battery model's
   * movement or spike urge at or below it plays nothing) and how long
   * movement and spike notes last. `history`: how far back what
   * each battery has played is remembered, as battery model inputs
   * (played-notes.ts).
   */
  notes: NoteSettings & {
    history: Omit<PlayedNotesSettings, "health" | "lowestNote" | "highestNote">;
  };
};

// ---- SETTINGS -------------------------------------------------------------------
// Units throughout: `Ms` = milliseconds of signal time (which `--speed`
// compresses), `Mv` = millivolts. Values are first guesses for moss, to be
// tuned on real recordings.

const SETTINGS: Config = {
  /** 50 ms = 20 readings per second of signal time. */
  readingIntervalMs: 50,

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
  /**
   * The choir's slow inputs, over hours. Fixed scales, so they say where the
   * sculpture is, not how it compares with its own recent past. First
   * guesses: tune both from a recording several hours long.
   */
  choirMeasurements: [
    // How healthy, over the last hour: 0 mV -> 0, 1200 mV -> 1 (dying below
    // 200 = 0.17, dense from 800 = 0.67, drowned above 1000 = 0.83). An
    // ordinary ~550 mV is 0.46.
    {
      name: "health level",
      type: "level",
      everyMs: 10 * SECOND,
      memoryMs: HOUR,
      scale: { between: [0, 1200] },
      neutral: 0.46,
    },
    // Which way health is going, over hours: the last half hour against the
    // last three. Falling 20 mV an hour or faster -> 0, steady 0.5, rising
    // 20 mV an hour or faster -> 1.
    {
      name: "health trend",
      type: "change",
      everyMs: 10 * SECOND,
      shortMemoryMs: 30 * MINUTE,
      longMemoryMs: 3 * HOUR,
      scale: { between: [-20, 20] },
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
  brokenBatteries: "fillIn",

  // Conservative, so solos are rare: over the 4 h recording of 23 Nov, two
  // brief, gentle leads (rogue at most 0.31) and no delta. Lower rogueFrom for
  // more. Tune by ear; changing these needs no retraining.
  delta: {
    // A battery's now (10 s, so a spike does not lead) against its course (2 min).
    nowMemoryMs: 10 * SECOND,
    courseMemoryMs: 2 * MINUTE,
    // Its usual straying is learnt over 30 min; nobody leads before that much is heard.
    usualMemoryMs: 30 * MINUTE,
    // Leads from 4 times its usual straying, fully from 8.
    rogueFrom: 4,
    rogueFull: 8,
    // Batteries 30 mV or more apart are out of each other's reach.
    reachMv: 30,
    // A full leader beside a battery moving its way pulls it in in about 5 min;
    // a delta left alone washes away in about 20 min, 4 times faster in the strongest current.
    joinMs: 5 * MINUTE,
    washMs: 20 * MINUTE,
    currentWashes: 4,
    // A full leader passing a battery in voltage captures it 3 times in 10.
    captureChance: 0.3,
  },

  /** The boards are on the network, so their readings are accepted from any address. */
  liveInput: {
    host: "0.0.0.0",
    port: 9000,
    // Add a line per channel as boards are added; the order is ch1, ch2, ...
    // oscId: board number x 10 + channel (a = 1, b = 2, ...), so 002b is 22.
    channels: [
      { lilygoBatteryId: "/sw/001a", oscId: 11 },
      { lilygoBatteryId: "/sw/001b", oscId: 12 },
      { lilygoBatteryId: "/sw/002a", oscId: 21 },
      { lilygoBatteryId: "/sw/002b", oscId: 22 },
      { lilygoBatteryId: "/sw/003a", oscId: 31 },
      { lilygoBatteryId: "/sw/003b", oscId: 32 },
      { lilygoBatteryId: "/sw/004a", oscId: 41 },
      { lilygoBatteryId: "/sw/004b", oscId: 42 },
      { lilygoBatteryId: "/sw/005a", oscId: 51 },
      { lilygoBatteryId: "/sw/005b", oscId: 52 },
      { lilygoBatteryId: "/sw/005c", oscId: 53 },
      { lilygoBatteryId: "/sw/005d", oscId: 54 },
    ],
    // /<board>/scene switches the board's screen view; it is not a reading.
    ignore: ["scene"],
  },
  lessons: {
    choir: "data/training/lessons/choir.json",
    battery: "data/training/lessons/battery.json",
    deltaChoir: "data/training/lessons/delta-choir.json",
    deltaBattery: "data/training/lessons/delta-battery.json",
  },
  /**
   * The RNBO runner on the same machine (this program runs on the Pi beside
   * it), on its OSC port 1234. Another machine's address sends there instead;
   * a broadcast host (255.255.255.255) reaches every listener on the Wi-Fi,
   * e.g. the SuperCollider stand-in.
   */
  output: {
    host: "127.0.0.1",
    port: 1234,
    address: "/standing-wave-machine/choir",
    // The group model's outputs wander ~10 of 127 every second; a 3 s glide keeps their drift and loses the flicker.
    choirGlideMs: 3_000,
    stateAddress: "/standing-wave-machine/battery/state",
    stateEveryMs: 250,
    healthAddress: "/standing-wave-machine/battery/health",
    movementAddress: "/standing-wave-machine/battery/movement",
    spikeAddress: "/standing-wave-machine/spike",
  },
  notes: {
    // A movement or spike urge at or below this plays nothing, so a quiet battery sends no such notes.
    urgeFloor: 0.2,
    // At most one movement note a second per battery, however eager its model.
    movementGapMs: 1_000,
    lowestNote: 36,
    highestNote: 96,
    // Movement and spike notes: from a short blip to a long swell, as the battery model's duration says.
    durationMs: [150, 4_000],
    // "since last note" is full after 8 s; "notes lately" counts the last 30 s, 40 notes = full, so an
    // ordinary pattern (~20 notes in 30 s at 80 BPM) reads ~0.5, where the plan's "mid-phrase" sits.
    history: {
      sinceLastNoteFullMs: 8_000,
      notesLatelyMs: 30_000,
      notesLatelyFull: 40,
    },
  },
  composition: {
    steps: 8,
    // How many octaves each battery's pattern ranges over, centred in notes' range (36-96 holds 5).
    octaves: 4,
    // Battery health zones (mV): below 200 dying, 200-800 healthy, 800-1000 dense, above 1000 drowned.
    health: { dyingBelowMv: 200, denseFromMv: 800, drownedAboveMv: 1_000 },
    // Slow when dying, fast when drowned.
    tempoBpm: {
      dying: [40, 60],
      healthy: [60, 100],
      dense: [100, 130],
      drowned: [130, 180],
    },
    // Steps of a pattern changed per bar, as the battery model's change goes 0 to 1.
    changesPerBar: { still: 0.1, moving: 3 },
    // How often the shared key moves, as the batteries' average key moving goes 0 to 1.
    keyChangesPerMinute: { still: 0.1, moving: 4 },
    // Note length in steps, as the battery model's duration goes 0 to 1: staccato to a drone over four steps.
    durationSteps: [0.25, 4],
    movementInput: "stirred up now",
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
  if (config.channelMeasurements.length === 0)
    throw new RangeError("channelMeasurements is empty");
  config.choirMeasurements.forEach((measurement, index) => checkMeasurement(measurement, `choirMeasurements[${index}]`));
  config.channelMeasurements.forEach((measurement, index) => {
    checkMeasurement(measurement, `channelMeasurements[${index}]`);
    // Training plans set inputs by name, so a name must say which one.
    const { name } = measurement;
    if (
      name !== undefined &&
      config.channelMeasurements.findIndex((other) => other.name === name) !==
        index
    )
      throw new RangeError(
        `channelMeasurements[${index}].name "${name}" is already used`,
      );
  });
  // The program adds inputs of its own ("board activity", "<name> vs others", ...); none may share a name.
  for (const inputs of [
    [...channelInputs(config.channelMeasurements), ...PLAYED_INPUTS],
    groupInputs(config.channelMeasurements, config.choirMeasurements),
  ]) {
    const names = inputs.map((input) => input.name);
    const twice = names.find((name, index) => names.indexOf(name) !== index);
    if (twice !== undefined)
      throw new RangeError(
        `channelMeasurements, choirMeasurements: the input name "${twice}" would appear twice; rename that measurement`,
      );
  }
  const { unconfirmedConfidence, ...spikeAmounts } = config.spikes;
  for (const [name, value] of Object.entries(spikeAmounts))
    requirePositive(`spikes.${name}`, value);
  if (!(unconfirmedConfidence >= 0 && unconfirmedConfidence <= 1))
    throw new RangeError(
      `spikes.unconfirmedConfidence must be between 0 and 1, got ${unconfirmedConfidence}`,
    );
  if (config.delta !== undefined) checkDelta(config.delta, requirePositive);
  checkLiveChannels(config.liveInput.channels);
  const { brokenBatteries } = config;
  if (brokenBatteries !== "fillIn" && brokenBatteries !== "leaveOut")
    throw new RangeError(
      `brokenBatteries must be "fillIn" or "leaveOut", got "${String(brokenBatteries)}"`,
    );
  for (const [name, path] of Object.entries(config.lessons))
    if (path.trim() === "")
      throw new RangeError(`lessons.${name} must be a path`);
  const { notes } = config;
  if (
    !(
      Number.isInteger(notes.lowestNote) &&
      Number.isInteger(notes.highestNote) &&
      notes.lowestNote >= 0 &&
      notes.highestNote <= 127 &&
      notes.lowestNote < notes.highestNote
    )
  )
    throw new RangeError(
      `notes.lowestNote must be below highestNote, both 0-127, got ${notes.lowestNote} and ${notes.highestNote}`,
    );
  requirePositive("notes.movementGapMs", notes.movementGapMs);
  if (!(notes.urgeFloor >= 0 && notes.urgeFloor <= 1))
    throw new RangeError(`notes.urgeFloor must be 0-1, got ${notes.urgeFloor}`);
  const [shortestMs, longestMs] = notes.durationMs;
  if (!(shortestMs > 0 && longestMs >= shortestMs))
    throw new RangeError(
      "notes.durationMs must be [shortest, longest], both above 0",
    );
  for (const [name, value] of Object.entries(notes.history))
    requirePositive(`notes.history.${name}`, value);
  const { composition } = config;
  const { dyingBelowMv, denseFromMv, drownedAboveMv } = composition.health;
  if (
    !(
      dyingBelowMv > 0 &&
      dyingBelowMv < denseFromMv &&
      denseFromMv < drownedAboveMv
    )
  )
    throw new RangeError(
      "composition.health must rise: 0 < dyingBelowMv < denseFromMv < drownedAboveMv",
    );
  for (const [zone, [slowest, fastest]] of Object.entries(composition.tempoBpm))
    if (!(slowest > 0 && fastest >= slowest))
      throw new RangeError(
        `composition.tempoBpm.${zone} must be [slowest, fastest], both above 0`,
      );
  if (!(Number.isInteger(composition.steps) && composition.steps > 0))
    throw new RangeError(
      `composition.steps must be a whole number above 0, got ${composition.steps}`,
    );
  const mostOctaves = Math.floor((notes.highestNote - notes.lowestNote) / 12);
  if (!(Number.isInteger(composition.octaves) && composition.octaves >= 1 && composition.octaves <= mostOctaves))
    throw new RangeError(
      `composition.octaves must be a whole number from 1 to ${mostOctaves} (the note range ${notes.lowestNote}-${notes.highestNote}), got ${composition.octaves}`,
    );
  const [shortestSteps, longestSteps] = composition.durationSteps;
  if (!(shortestSteps > 0 && longestSteps >= shortestSteps))
    throw new RangeError(
      "composition.durationSteps must be [shortest, longest], both above 0",
    );
  const batteryInputNames = channelInputs(config.channelMeasurements).map(
    (input) => input.name,
  );
  if (!batteryInputNames.includes(composition.movementInput))
    throw new RangeError(
      `composition.movementInput "${composition.movementInput}" is not a battery input; the inputs are: ${batteryInputNames.join(", ")}`,
    );
  requirePositive("output.stateEveryMs", config.output.stateEveryMs);
  if (!(config.output.choirGlideMs >= 0))
    throw new RangeError(`output.choirGlideMs must be 0 or more, got ${config.output.choirGlideMs}`);
  for (const name of [
    "address",
    "stateAddress",
    "healthAddress",
    "movementAddress",
    "spikeAddress",
  ] as const) {
    if (!config.output[name].startsWith("/"))
      throw new RangeError(
        `output.${name} must start with "/", got "${config.output[name]}"`,
      );
  }
  const ports: [string, number][] = [
    ["liveInput.port", config.liveInput.port],
    ["output.port", config.output.port],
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

function checkLiveChannels(channels: Config["liveInput"]["channels"]): void {
  if (channels.length === 0)
    throw new RangeError("liveInput.channels is empty");
  if (channels.length > MAX_CHANNELS) {
    throw new RangeError(
      `liveInput.channels has ${channels.length} channels; at most ${MAX_CHANNELS}`,
    );
  }
  channels.forEach(({ lilygoBatteryId: address, oscId }, index) => {
    if (!address.startsWith("/"))
      throw new RangeError(
        `liveInput.channels[${index}].lilygoBatteryId must start with "/", got "${address}"`,
      );
    if (
      channels.findIndex((other) => other.lilygoBatteryId === address) !== index
    )
      throw new RangeError(`liveInput.channels lists ${address} twice`);
    if (!(Number.isInteger(oscId) && oscId > 0))
      throw new RangeError(
        `liveInput.channels[${index}].oscId must be a whole number above 0, got ${oscId}`,
      );
    const first = channels.find((other) => other.oscId === oscId);
    if (first !== undefined && first.lilygoBatteryId !== address)
      throw new RangeError(
        `liveInput.channels[${index}].oscId ${oscId} is already used by ${first.lilygoBatteryId}`,
      );
  });
}

/** The delta's settings, when it is on: amounts above 0, rogueFull above rogueFrom, captureChance a chance. */
function checkDelta(delta: DeltaSettings, requirePositive: (name: string, value: number) => void): void {
  const { captureChance, ...amounts } = delta;
  for (const [name, value] of Object.entries(amounts)) requirePositive(`delta.${name}`, value);
  if (!(delta.rogueFull > delta.rogueFrom))
    throw new RangeError(`delta.rogueFull must be above delta.rogueFrom, got ${delta.rogueFull} and ${delta.rogueFrom}`);
  if (!(captureChance >= 0 && captureChance <= 1))
    throw new RangeError(`delta.captureChance must be between 0 and 1, got ${captureChance}`);
}
