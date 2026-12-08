// Requirement tests for checkConfig: a workable config passes, and anything
// unusable stops start-up with an error naming the setting. Uses its own
// config objects, never the settings in config.ts.
import { describe, expect, it } from "vitest";
import { checkConfig, type Config } from "./config.js";
import type { DeltaSettings } from "./delta.js";
import type { Measurement } from "./measurements/index.js";
import { HOUR, MINUTE, SECOND } from "./signal/index.js";

const spread: Measurement = { type: "spread", everyMs: SECOND, memoryMs: MINUTE };

const DELTA: DeltaSettings = {
  nowMemoryMs: 2 * SECOND,
  courseMemoryMs: 4 * SECOND,
  usualMemoryMs: 10 * SECOND,
  rogueFrom: 4,
  rogueFull: 8,
  reachMv: 30,
  joinMs: 5 * SECOND,
  washMs: 20 * SECOND,
  currentWashes: 4,
  captureChance: 0.3,
};

const workable: Config = {
  readingIntervalMs: 50,
  channelMeasurements: [spread],
  choirMeasurements: [],
  spikes: { thresholdMemoryMs: 30_000, deviations: 3, fullStrengthDeviations: 8, confirmWithinMs: 1_000, unconfirmedConfidence: 0.5, fadeMs: 10_000 },
  sendRateHz: 20,
  outputCount: 6,
  brokenBatteries: "fillIn",
  delta: DELTA,
  liveInput: { host: "0.0.0.0", port: 9000, channels: [{ lilygoBatteryId: "/sw/001a", oscId: 11 }, { lilygoBatteryId: "/sw/002a", oscId: 21 }], ignore: ["scene"] },
  output: {
    host: "255.255.255.255",
    port: 7400,
    address: "/standing-wave-machine/choir",
    choirGlideMs: 3_000,
    stateAddress: "/standing-wave-machine/battery/state",
    stateEveryMs: 250,
    healthAddress: "/standing-wave-machine/battery/health",
    movementAddress: "/standing-wave-machine/battery/movement",
    spikeAddress: "/standing-wave-machine/spike",
  },
  notes: {
    urgeFloor: 0.2,
    movementGapMs: 1_000,
    lowestNote: 36,
    highestNote: 96,
    durationMs: [150, 4_000],
    history: { sinceLastNoteFullMs: 8_000, notesLatelyMs: 30_000, notesLatelyFull: 16 },
  },
  composition: {
    steps: 8,
    octaves: 2,
    health: { dyingBelowMv: 200, denseFromMv: 800, drownedAboveMv: 1_000 },
    tempoBpm: { dying: [40, 60], healthy: [60, 100], dense: [100, 130], drowned: [130, 180] },
    changesPerBar: { still: 0.05, moving: 0.8 },
    keyChangesPerMinute: { still: 0.2, moving: 6 },
    durationSteps: [0.25, 4],
    movementInput: "measurement 1",
  },
  lessons: {
    choir: "data/training/lessons/choir.json",
    battery: "data/training/lessons/battery.json",
    deltaChoir: "data/training/lessons/delta-choir.json",
    deltaBattery: "data/training/lessons/delta-battery.json",
  },
};

describe("checkConfig", () => {
  it("accepts a workable config", () => {
    expect(() => checkConfig(workable)).not.toThrow();
  });

  it("accepts a workable config with the delta switched off (left out)", () => {
    const { delta: _, ...withoutDelta } = workable;
    expect(() => checkConfig(withoutDelta)).not.toThrow();
  });

  it.each<[string, Partial<Config>, RegExp]>([
    [
      "no file for the battery model's lessons",
      { lessons: { ...workable.lessons, battery: "" } },
      /lessons.battery must be a path/,
    ],
    [
      "a channel measurement named like an input the program adds itself",
      { channelMeasurements: [{ ...spread, name: "board activity" }] },
      /input name "board activity" would appear twice; rename that measurement/,
    ],
    [
      "a name that clashes once \"vs others\" is added",
      { channelMeasurements: [{ ...spread, name: "calm" }, { ...spread, name: "calm vs others" }] },
      /input name "calm vs others" would appear twice/,
    ],
    [
      "a battery that would lead fully before it leads at all",
      { delta: { ...DELTA, rogueFull: 3 } },
      /delta.rogueFull must be above delta.rogueFrom/,
    ],
    [
      "a capture chance that is not a chance",
      { delta: { ...DELTA, captureChance: 1.5 } },
      /delta.captureChance must be between 0 and 1, got 1.5/,
    ],
    [
      "a delta that never washes away",
      { delta: { ...DELTA, washMs: 0 } },
      /delta.washMs must be a positive number, got 0/,
    ],
    [
      "an unknown way to treat broken batteries",
      { brokenBatteries: "silence" as "leaveOut" },
      /brokenBatteries must be "fillIn" or "leaveOut", got "silence"/,
    ],
    ["no channel measurements", { channelMeasurements: [] }, /channelMeasurements is empty/],
    [
      "two channel measurements with the same name",
      { channelMeasurements: [{ ...spread, name: "calm" }, { ...spread, name: "calm" }] },
      /channelMeasurements\[1\]\.name "calm" is already used/,
    ],
    [
      "more confidence in an unconfirmed spike than a confirmed one",
      { spikes: { thresholdMemoryMs: 1, deviations: 3, fullStrengthDeviations: 8, confirmWithinMs: 1, unconfirmedConfidence: 1.5, fadeMs: 1 } },
      /spikes.unconfirmedConfidence must be between 0 and 1/,
    ],
    [
      "a zero spike fade",
      { spikes: { thresholdMemoryMs: 1, deviations: 3, fullStrengthDeviations: 8, confirmWithinMs: 1, unconfirmedConfidence: 0.5, fadeMs: 0 } },
      /spikes.fadeMs must be a positive number/,
    ],
    ["a zero reading interval", { readingIntervalMs: 0 }, /readingIntervalMs must be a positive number/],
    ["a negative send rate", { sendRateHz: -1 }, /sendRateHz must be a positive number/],
    ["no outputs", { outputCount: 0 }, /outputCount must be a whole number above 0/],
    ["no channel measurements", { channelMeasurements: [] }, /channelMeasurements is empty/],
    ["an unusable port", { liveInput: { host: "0.0.0.0", port: 70_000, channels: [{ lilygoBatteryId: "/sw/001a", oscId: 11 }], ignore: [] } }, /OSC port must be an integer/],
    [
      "two parts on one port",
      { liveInput: { host: "0.0.0.0", port: 7400, channels: [{ lilygoBatteryId: "/sw/001a", oscId: 11 }], ignore: [] } },
      /liveInput.port and output.port are both 7400/,
    ],
    ["no live channels", { liveInput: { host: "0.0.0.0", port: 9000, channels: [], ignore: [] } }, /liveInput.channels is empty/],
    [
      "a live channel listed twice",
      { liveInput: { host: "0.0.0.0", port: 9000, channels: [{ lilygoBatteryId: "/sw/001", oscId: 11 }, { lilygoBatteryId: "/sw/001", oscId: 12 }], ignore: [] } },
      /liveInput.channels lists \/sw\/001 twice/,
    ],
    [
      "a live channel without a leading slash",
      { liveInput: { host: "0.0.0.0", port: 9000, channels: [{ lilygoBatteryId: "sw/001", oscId: 11 }], ignore: [] } },
      /liveInput.channels\[0\].lilygoBatteryId must start with "\/"/,
    ],
    [
      "more live channels than a Frame can hold",
      { liveInput: { host: "0.0.0.0", port: 9000, channels: Array.from({ length: 17 }, (_, i) => ({ lilygoBatteryId: `/sw/${i}`, oscId: i + 1 })), ignore: [] } },
      /liveInput.channels has 17 channels; at most 16/,
    ],
    [
      "a battery id used twice",
      { liveInput: { host: "0.0.0.0", port: 9000, channels: [{ lilygoBatteryId: "/sw/001a", oscId: 11 }, { lilygoBatteryId: "/sw/001b", oscId: 11 }], ignore: [] } },
      /liveInput.channels\[1\].oscId 11 is already used by \/sw\/001a/,
    ],
    [
      "a battery id that is not a whole number above 0",
      { liveInput: { host: "0.0.0.0", port: 9000, channels: [{ lilygoBatteryId: "/sw/001a", oscId: 1.5 }], ignore: [] } },
      /liveInput.channels\[0\].oscId must be a whole number above 0, got 1.5/,
    ],
    [
      "a measurement named like an input the program adds about what was played",
      { channelMeasurements: [{ ...spread, name: "health" }] },
      /the input name "health" would appear twice/,
    ],
    [
      "movement and spike notes that end before they start",
      { notes: { ...workable.notes, durationMs: [500, 100] } },
      /notes.durationMs must be \[shortest, longest\]/,
    ],
    ["an urge floor outside 0-1", { notes: { ...workable.notes, urgeFloor: 1.5 } }, /notes.urgeFloor must be 0-1/],
    [
      "health notes with no length",
      { composition: { ...workable.composition, durationSteps: [0, 4] } },
      /composition.durationSteps must be \[shortest, longest\]/,
    ],
    [
      "health patterns spread over more octaves than the note range holds",
      { composition: { ...workable.composition, octaves: 6 } },
      /composition.octaves must be a whole number from 1 to 5 \(the note range 36-96\), got 6/,
    ],
    [
      "a lowest note above the highest",
      { notes: { ...workable.notes, lowestNote: 90, highestNote: 40 } },
      /notes.lowestNote must be below highestNote, both 0-127/,
    ],
    [
      "movement from an input the batteries do not have",
      { composition: { ...workable.composition, movementInput: "wobble" } },
      /composition.movementInput "wobble" is not a battery input; the inputs are: measurement 1, /,
    ],
    ["an unusable output port", { output: { ...workable.output, port: 0 } }, /OSC port/],
    ["an output address without a leading slash", { output: { ...workable.output, address: "moss" } }, /output.address must start with "\/"/],
    [
      "a channel output address without a leading slash",
      { output: { ...workable.output, healthAddress: "battery" } },
      /output.healthAddress must start with "\/"/,
    ],
  ])("refuses %s", (_, change, error) => {
    expect(() => checkConfig({ ...workable, ...change })).toThrow(error);
  });

  it.each<[string, Measurement, RegExp]>([
    [
      "a long memory no longer than the short one",
      { type: "change", everyMs: SECOND, shortMemoryMs: MINUTE, longMemoryMs: MINUTE },
      /channelMeasurements\[1\]\.longMemoryMs must be greater than shortMemoryMs/,
    ],
    ["a negative listening interval", { type: "spread", everyMs: -1, memoryMs: MINUTE }, /channelMeasurements\[1\]\.everyMs must be 0 or more/],
    [
      "a zero scaling window",
      { type: "spread", everyMs: 0, memoryMs: MINUTE, scale: { overMs: 0, minimumRange: 1 } },
      /channelMeasurements\[1\]\.scale\.overMs/,
    ],
    [
      "a fixed scale whose top is not above its bottom",
      { type: "level", everyMs: SECOND, memoryMs: HOUR, scale: { between: [600, 600] } },
      /channelMeasurements\[1\]\.scale\.between must be \[bottom, top\] with top above bottom/,
    ],
  ])("refuses a measurement with %s, naming its position and setting", (_, measurement, error) => {
    expect(() => checkConfig({ ...workable, channelMeasurements: [spread, measurement] })).toThrow(error);
  });
});
