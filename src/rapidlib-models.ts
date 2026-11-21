// The two RapidLib models and how their inputs are measured, built the same
// way by train.ts and run-rapidlib.ts so saved examples always fit: the group
// model (the whole sculpture, also hearing the choir measurements) and the channel model (run on each battery:
// its measurements and what it has just played in, the composer's controls
// and the note urges out). Is handed the settings it uses; no file or OSC access.
import { VOICE_CONTROLS, type CompositionSettings } from "./composition.js";
import { RapidLibEngine } from "./engines/rapidlib.js";
import {
  ChannelMeasurer,
  channelInputs,
  groupInputs,
  type Measurement,
  type NamedInput,
  type SpikeSettings,
} from "./measurements/index.js";
import { URGES } from "./notes.js";
import { PLAYED_INPUTS, PlayedNotes, type PlayedNotesSettings } from "./played-notes.js";
import { longestMemoryMs } from "./training.js";

export type RapidLibModelSettings = {
  channelMeasurements: readonly Measurement[];
  choirMeasurements: readonly Measurement[];
  spikes: SpikeSettings;
  outputCount: number;
  brokenBatteries: "fillIn" | "leaveOut";
  composition: Pick<CompositionSettings, "health">;
  notes: Pick<PlayedNotesSettings, "lowestNote" | "highestNote"> & {
    history: Omit<PlayedNotesSettings, "health" | "lowestNote" | "highestNote">;
  };
};

/** The channel model's outputs, by name: the composer's controls, then the urges for movement and spike notes. */
export const CHANNEL_OUTPUTS: readonly NamedInput[] = [...VOICE_CONTROLS, ...URGES];

export function createRapidLibModels(settings: RapidLibModelSettings): {
  group: RapidLibEngine;
  channel: RapidLibEngine;
  createMeasurer: () => ChannelMeasurer;
  /** A fresh record of what each battery has played, for the channel model's last inputs. */
  createPlayedNotes: () => PlayedNotes;
  /** Each battery's full inputs: its measurements, then what it has just played (at `nowMs`, by id). */
  channelInputsOf: (perChannel: readonly number[][], mv: readonly number[], ids: readonly number[], played: PlayedNotes, nowMs: number) => number[][];
  /** Each model's inputs and the channel model's outputs by name, for describing situations. */
  channelInputs: NamedInput[];
  groupInputs: NamedInput[];
  channelOutputs: readonly NamedInput[];
  /** Signal time before every input has settled. */
  settleMs: number;
} {
  const { channelMeasurements: measurements, choirMeasurements, spikes } = settings;
  const played: PlayedNotesSettings = {
    health: settings.composition.health,
    lowestNote: settings.notes.lowestNote,
    highestNote: settings.notes.highestNote,
    ...settings.notes.history,
  };
  const named = {
    channelInputs: [...channelInputs(measurements), ...PLAYED_INPUTS],
    groupInputs: groupInputs(measurements, choirMeasurements),
    channelOutputs: CHANNEL_OUTPUTS,
  };
  // Saved with the examples: examples made with other inputs or outputs are refused.
  const inputs = (model: string) => ({ model, measurements, spikes });
  return {
    ...named,
    group: new RapidLibEngine({
      inputCount: named.groupInputs.length,
      outputCount: settings.outputCount,
      inputs: { ...inputs("group"), choirMeasurements },
    }),
    channel: new RapidLibEngine({
      inputCount: named.channelInputs.length,
      outputCount: CHANNEL_OUTPUTS.length,
      inputs: { ...inputs("channel"), played, names: named.channelInputs.map(({ name }) => name), outputs: CHANNEL_OUTPUTS.map(({ name }) => name) },
    }),
    createMeasurer: () => new ChannelMeasurer(measurements, spikes, settings.brokenBatteries, choirMeasurements),
    createPlayedNotes: () => new PlayedNotes(played),
    channelInputsOf: (perChannel, mv, ids, playedNotes, nowMs) =>
      perChannel.map((measured, channel) => [
        ...measured,
        ...playedNotes.inputs(ids[channel] ?? channel + 1, nowMs, mv[channel] ?? 0),
      ]),
    settleMs: Math.max(longestMemoryMs([...measurements, ...choirMeasurements]), spikes.thresholdMemoryMs),
  };
}
