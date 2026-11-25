// The two RapidLib models and how their inputs are measured, built the same
// way by train.ts and run-rapidlib.ts so saved lessons always fit: the choir
// model (all the batteries together, also hearing the choir measurements and
// the web) and the battery model (run on each battery: its measurements, its
// place in the web and what it has just played in, the composer's controls
// and the note urges out). Is handed the settings it uses; no file or OSC access.
import { VOICE_CONTROLS, type CompositionSettings } from "./composition.js";
import { RapidLibEngine } from "./engines/rapidlib.js";
import {
  ChannelMeasurer,
  channelInputs,
  groupInputs,
  type ChannelSnapshot,
  type Measurement,
  type NamedInput,
  type SpikeSettings,
} from "./measurements/index.js";
import type { Frame } from "./signal/index.js";
import { WEB_BATTERY_INPUTS, WEB_GROUP_INPUTS, Web, type WebNow, type WebSettings } from "./web.js";
import { URGES } from "./notes.js";
import { PLAYED_INPUTS, PlayedNotes, type PlayedNotesSettings } from "./played-notes.js";
import { longestMemoryMs } from "./training.js";

export type RapidLibModelSettings = {
  channelMeasurements: readonly Measurement[];
  choirMeasurements: readonly Measurement[];
  spikes: SpikeSettings;
  outputCount: number;
  brokenBatteries: "fillIn" | "leaveOut";
  web: WebSettings;
  composition: Pick<CompositionSettings, "health">;
  notes: Pick<PlayedNotesSettings, "lowestNote" | "highestNote"> & {
    history: Omit<PlayedNotesSettings, "health" | "lowestNote" | "highestNote">;
  };
};

/** The battery model's outputs, by name: the composer's controls, then the urges for movement and spike notes. */
export const BATTERY_OUTPUTS: readonly NamedInput[] = [...VOICE_CONTROLS, ...URGES];

/** A frame measured: each battery's and the choir's inputs, the web's included, and the web itself, for the composer. */
export type WovenSnapshot = ChannelSnapshot & { web: WebNow };

export function createRapidLibModels(settings: RapidLibModelSettings): {
  choir: RapidLibEngine;
  battery: RapidLibEngine;
  createMeasurer: () => { measure(frame: Frame): WovenSnapshot };
  /** A fresh record of what each battery has played, for the battery model's last inputs. */
  createPlayedNotes: () => PlayedNotes;
  /** Each battery's full inputs: its measurements, then what it has just played (at `nowMs`, by id). */
  batteryInputsOf: (perChannel: readonly number[][], mv: readonly number[], ids: readonly number[], played: PlayedNotes, nowMs: number) => number[][];
  /** Each model's inputs and the battery model's outputs by name, for describing situations. */
  batteryInputs: NamedInput[];
  choirInputs: NamedInput[];
  batteryOutputs: readonly NamedInput[];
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
    batteryInputs: [...channelInputs(measurements), ...WEB_BATTERY_INPUTS, ...PLAYED_INPUTS],
    choirInputs: [...groupInputs(measurements, choirMeasurements), ...WEB_GROUP_INPUTS],
    batteryOutputs: BATTERY_OUTPUTS,
  };
  // Saved with the lessons: lessons made with other inputs or outputs are refused.
  const inputs = (model: string) => ({ model, measurements, spikes });
  return {
    ...named,
    choir: new RapidLibEngine({
      inputCount: named.choirInputs.length,
      outputCount: settings.outputCount,
      inputs: { ...inputs("choir"), choirMeasurements, web: WEB_GROUP_INPUTS.map(({ name }) => name) },
    }),
    battery: new RapidLibEngine({
      inputCount: named.batteryInputs.length,
      outputCount: BATTERY_OUTPUTS.length,
      inputs: { ...inputs("battery"), played, names: named.batteryInputs.map(({ name }) => name), outputs: BATTERY_OUTPUTS.map(({ name }) => name) },
    }),
    createMeasurer: () => {
      const measurer = new ChannelMeasurer(measurements, spikes, settings.brokenBatteries, choirMeasurements);
      const web = new Web(settings.web, 1);
      return {
        measure(frame) {
          const snapshot = measurer.measure(frame);
          // A battery not sending neither leads nor is pulled, filled in or left out: its stand-in is not its own movement.
          const counted = snapshot.broken.map((broken) => !broken);
          const now = web.update(frame.t, frame.channels, counted);
          return {
            ...snapshot,
            perChannel: snapshot.perChannel.map((inputs, channel) => [...inputs, ...(now.battery[channel] ?? [])]),
            group: [...snapshot.group, ...now.group],
            web: now,
          };
        },
      };
    },
    createPlayedNotes: () => new PlayedNotes(played),
    batteryInputsOf: (perChannel, mv, ids, playedNotes, nowMs) =>
      perChannel.map((measured, channel) => [
        ...measured,
        ...playedNotes.inputs(ids[channel] ?? channel + 1, nowMs, mv[channel] ?? 0),
      ]),
    settleMs: Math.max(longestMemoryMs([...measurements, ...choirMeasurements]), spikes.thresholdMemoryMs, settings.web.usualMemoryMs),
  };
}
