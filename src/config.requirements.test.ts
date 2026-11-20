// Requirement tests for checkConfig: a workable config passes, and anything
// unusable stops start-up with an error naming the setting. Uses its own
// config objects, never the settings in config.ts.
import { describe, expect, it } from "vitest";
import { checkConfig, type Config } from "./config.js";
import type { Measurement } from "./measurements/index.js";
import { MINUTE, SECOND } from "./signal/index.js";

const spread: Measurement = { type: "spread", everyMs: SECOND, memoryMs: MINUTE };

const workable: Config = {
  readingIntervalMs: 50,
  measurements: [spread],
  channelMeasurements: [spread],
  spikes: { thresholdMemoryMs: 30_000, deviations: 3, fullStrengthDeviations: 8, confirmWithinMs: 1_000, unconfirmedConfidence: 0.5, fadeMs: 10_000 },
  sendRateHz: 20,
  outputCount: 6,
  channelOutputCount: 3,
  oscHost: "127.0.0.1",
  liveInput: { host: "0.0.0.0", port: 9000, channels: ["/sw/001", "/sw/002a"], ignore: ["scene"], quietChannels: "fillIn" },
  output: {
    host: "255.255.255.255",
    port: 7400,
    address: "/moss/outputs",
    channelAddress: "/moss/battery",
    spikeAddress: "/moss/spike",
  },
  wekinator: { inputPort: 6448, outputPort: 12000 },
  rapidlib: {
    groupExamplesFile: "data/training/rapidlib/group-examples.json",
    channelExamplesFile: "data/training/rapidlib/channel-examples.json",
  },
};

describe("checkConfig", () => {
  it("accepts a workable config", () => {
    expect(() => checkConfig(workable)).not.toThrow();
  });

  it.each<[string, Partial<Config>, RegExp]>([
    [
      "no RapidLib channel examples file",
      { rapidlib: { groupExamplesFile: "a.json", channelExamplesFile: "" } },
      /rapidlib.channelExamplesFile must be a path/,
    ],
    [
      "a channel measurement named like an input the program adds itself",
      { channelMeasurements: [{ ...spread, name: "board activity" }] },
      /input name "board activity" would appear twice; rename that channel measurement/,
    ],
    [
      "a name that clashes once \"vs others\" is added",
      { channelMeasurements: [{ ...spread, name: "calm" }, { ...spread, name: "calm vs others" }] },
      /input name "calm vs others" would appear twice/,
    ],
    [
      "an unknown way to treat quiet channels",
      { liveInput: { ...workable.liveInput, quietChannels: "silence" as "zero" } },
      /liveInput.quietChannels must be "fillIn" or "zero", got "silence"/,
    ],
    ["no channel measurements", { channelMeasurements: [] }, /channelMeasurements is empty/],
    [
      "two channel measurements with the same name",
      { channelMeasurements: [{ ...spread, name: "calm" }, { ...spread, name: "calm" }] },
      /channelMeasurements\[1\]\.name "calm" is already used/,
    ],
    ["no channel outputs", { channelOutputCount: 0 }, /channelOutputCount must be a whole number above 0/],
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
    ["no measurements", { measurements: [] }, /measurements is empty/],
    ["an unusable port", { wekinator: { inputPort: 70_000, outputPort: 12000 } }, /OSC port must be an integer/],
    [
      "two parts on one port",
      { liveInput: { host: "0.0.0.0", port: 12000, channels: ["/sw/001"], ignore: [], quietChannels: "fillIn" } },
      /liveInput.port and wekinator.outputPort are both 12000/,
    ],
    ["no live channels", { liveInput: { host: "0.0.0.0", port: 9000, channels: [], ignore: [], quietChannels: "fillIn" } }, /liveInput.channels is empty/],
    [
      "a live channel listed twice",
      { liveInput: { host: "0.0.0.0", port: 9000, channels: ["/sw/001", "/sw/001"], ignore: [], quietChannels: "fillIn" } },
      /liveInput.channels lists \/sw\/001 twice/,
    ],
    [
      "a live channel without a leading slash",
      { liveInput: { host: "0.0.0.0", port: 9000, channels: ["sw/001"], ignore: [], quietChannels: "fillIn" } },
      /liveInput.channels\[0\] must start with "\/"/,
    ],
    [
      "more live channels than a Frame can hold",
      { liveInput: { host: "0.0.0.0", port: 9000, channels: Array.from({ length: 17 }, (_, i) => `/sw/${i}`), ignore: [], quietChannels: "fillIn" } },
      /liveInput.channels has 17 channels; at most 16/,
    ],
    ["an unusable output port", { output: { ...workable.output, port: 0 } }, /OSC port/],
    ["an output address without a leading slash", { output: { ...workable.output, address: "moss" } }, /output.address must start with "\/"/],
    [
      "a channel output address without a leading slash",
      { output: { ...workable.output, channelAddress: "battery" } },
      /output.channelAddress must start with "\/"/,
    ],
  ])("refuses %s", (_, change, error) => {
    expect(() => checkConfig({ ...workable, ...change })).toThrow(error);
  });

  it.each<[string, Measurement, RegExp]>([
    [
      "a long memory no longer than the short one",
      { type: "change", everyMs: SECOND, shortMemoryMs: MINUTE, longMemoryMs: MINUTE },
      /measurements\[1\]\.longMemoryMs must be greater than shortMemoryMs/,
    ],
    ["a negative listening interval", { type: "spread", everyMs: -1, memoryMs: MINUTE }, /measurements\[1\]\.everyMs must be 0 or more/],
    [
      "a zero scaling window",
      { type: "spread", everyMs: 0, memoryMs: MINUTE, scale: { overMs: 0, minimumRange: 1 } },
      /measurements\[1\]\.scale\.overMs/,
    ],
  ])("refuses a measurement with %s, naming its position and setting", (_, measurement, error) => {
    expect(() => checkConfig({ ...workable, measurements: [spread, measurement] })).toThrow(error);
  });
});
