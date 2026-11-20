// The two RapidLib models and how their inputs are measured, built the same
// way by train.ts and run-rapidlib.ts so saved examples always fit: the group
// model (the whole sculpture) and the channel model (run on each battery).
// Is handed the settings it uses; no file or OSC access of its own.
import { RapidLibEngine } from "./engines/rapidlib.js";
import {
  ChannelMeasurer,
  channelInputs,
  groupInputs,
  type Measurement,
  type NamedInput,
  type SpikeSettings,
} from "./measurements/index.js";
import { longestMemoryMs } from "./training.js";

export type RapidLibModelSettings = {
  channelMeasurements: readonly Measurement[];
  spikes: SpikeSettings;
  outputCount: number;
  channelOutputCount: number;
  brokenBatteries: "fillIn" | "leaveOut";
};

export function createRapidLibModels(settings: RapidLibModelSettings): {
  group: RapidLibEngine;
  channel: RapidLibEngine;
  createMeasurer: () => ChannelMeasurer;
  /** Each model's inputs by name, for describing situations. */
  channelInputs: NamedInput[];
  groupInputs: NamedInput[];
  /** Signal time before every input has settled. */
  settleMs: number;
} {
  const { channelMeasurements: measurements, spikes } = settings;
  // Saved with the examples: examples made with other measurements or spike settings are refused.
  const inputs = (model: string) => ({ model, measurements, spikes });
  const named = { channelInputs: channelInputs(measurements), groupInputs: groupInputs(measurements) };
  return {
    ...named,
    group: new RapidLibEngine({
      inputCount: named.groupInputs.length,
      outputCount: settings.outputCount,
      inputs: inputs("group"),
    }),
    channel: new RapidLibEngine({
      inputCount: named.channelInputs.length,
      outputCount: settings.channelOutputCount,
      inputs: inputs("channel"),
    }),
    createMeasurer: () => new ChannelMeasurer(measurements, spikes, settings.brokenBatteries),
    settleMs: Math.max(longestMemoryMs(measurements), spikes.thresholdMemoryMs),
  };
}
