// The RapidLib models and how their inputs are measured, built the same way
// by train.ts and run-rapidlib.ts so saved lessons always fit: the choir model
// (all the batteries together, also hearing the choir measurements) and the
// battery model (run on each battery: its measurements and what it has just
// played in, the composer's controls and the note urges out). The delta is an
// optional layer beside them: its own two models hear only the delta's inputs
// and suggest outputs, blended in as strongly as the delta is active
// (runBattery, runChoir), so while it is quiet, or switched off, or without
// lessons, the outputs are exactly the main models'.
// Is handed the settings it uses; no file or OSC access.
import { VOICE_CONTROLS, type CompositionSettings } from "./composition.js";
import { DELTA_BATTERY_INPUTS, DELTA_CHOIR_INPUTS, Delta, type DeltaNow, type DeltaSettings } from "./delta.js";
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
import { URGES } from "./notes.js";
import { PLAYED_INPUTS, PlayedNotes, type PlayedNotesSettings } from "./played-notes.js";
import type { Frame } from "./signal/index.js";
import { longestMemoryMs } from "./training.js";

export type RapidLibModelSettings = {
  channelMeasurements: readonly Measurement[];
  choirMeasurements: readonly Measurement[];
  spikes: SpikeSettings;
  outputCount: number;
  brokenBatteries: "fillIn" | "leaveOut";
  /** Leave out to switch the delta off. */
  delta?: DeltaSettings;
  composition: Pick<CompositionSettings, "health">;
  notes: Pick<PlayedNotesSettings, "lowestNote" | "highestNote"> & {
    history: Omit<PlayedNotesSettings, "health" | "lowestNote" | "highestNote">;
  };
};

/** The battery model's outputs, by name: the composer's controls, then the urges for movement and spike notes. */
export const BATTERY_OUTPUTS: readonly NamedInput[] = [...VOICE_CONTROLS, ...URGES];

/** A frame measured: each battery's and the choir's inputs, and the delta (who leads and follows), when it is on. */
export type MeasuredFrame = ChannelSnapshot & { delta?: DeltaNow };

/** Main outputs moved towards the delta's suggestion as far as `strength` (0-1): 0 leaves them exactly as they are. */
function blend(main: number[], suggestion: () => number[], strength: number): number[] {
  if (!(strength > 0)) return main;
  const suggested = suggestion();
  return main.map((value, i) => value + strength * ((suggested[i] ?? value) - value));
}

/** How active the delta is: its strongest input, 0 when nothing leads, pulls or flows. */
const strengthOf = (deltaInputs: readonly number[] | undefined): number => Math.min(1, Math.max(0, ...(deltaInputs ?? [])));

export function createRapidLibModels(settings: RapidLibModelSettings): {
  choir: RapidLibEngine;
  battery: RapidLibEngine;
  /** The delta's own models, when it is on: they hear only the delta's inputs. */
  delta: { battery: RapidLibEngine; choir: RapidLibEngine } | undefined;
  /** The battery model's outputs, with the delta's suggestion blended in as strongly as `deltaInputs` (DELTA_BATTERY_INPUTS) say. */
  runBattery: (inputs: readonly number[], deltaInputs: readonly number[] | undefined) => number[];
  /** The choir model's outputs, likewise with `deltaInputs` (DELTA_CHOIR_INPUTS). */
  runChoir: (inputs: readonly number[], deltaInputs: readonly number[] | undefined) => number[];
  createMeasurer: () => { measure(frame: Frame): MeasuredFrame };
  /** A fresh record of what each battery has played, for the battery model's last inputs. */
  createPlayedNotes: () => PlayedNotes;
  /** Each battery's full inputs: its measurements, then what it has just played (at `nowMs`, by id). */
  batteryInputsOf: (perChannel: readonly number[][], mv: readonly number[], ids: readonly number[], played: PlayedNotes, nowMs: number) => number[][];
  /** Each model's inputs and the battery model's outputs by name, for describing situations. */
  batteryInputs: NamedInput[];
  choirInputs: NamedInput[];
  batteryOutputs: readonly NamedInput[];
  deltaBatteryInputs: readonly NamedInput[];
  deltaChoirInputs: readonly NamedInput[];
  /** Signal time before every input has settled. */
  settleMs: number;
} {
  const { channelMeasurements: measurements, choirMeasurements, spikes, delta: deltaSettings } = settings;
  const played: PlayedNotesSettings = {
    health: settings.composition.health,
    lowestNote: settings.notes.lowestNote,
    highestNote: settings.notes.highestNote,
    ...settings.notes.history,
  };
  const named = {
    batteryInputs: [...channelInputs(measurements), ...PLAYED_INPUTS],
    choirInputs: groupInputs(measurements, choirMeasurements),
    batteryOutputs: BATTERY_OUTPUTS,
    deltaBatteryInputs: DELTA_BATTERY_INPUTS,
    deltaChoirInputs: DELTA_CHOIR_INPUTS,
  };
  const names = (inputs: readonly NamedInput[]) => inputs.map(({ name }) => name);
  // Saved with the lessons: lessons made with other inputs or outputs are refused.
  const inputs = (model: string) => ({ model, measurements, spikes });
  const choir = new RapidLibEngine({
    inputCount: named.choirInputs.length,
    outputCount: settings.outputCount,
    inputs: { ...inputs("choir"), choirMeasurements },
  });
  const battery = new RapidLibEngine({
    inputCount: named.batteryInputs.length,
    outputCount: BATTERY_OUTPUTS.length,
    inputs: { ...inputs("battery"), played, names: names(named.batteryInputs), outputs: names(BATTERY_OUTPUTS) },
  });
  const delta =
    deltaSettings === undefined
      ? undefined
      : {
          battery: new RapidLibEngine({
            inputCount: DELTA_BATTERY_INPUTS.length,
            outputCount: BATTERY_OUTPUTS.length,
            inputs: { model: "delta battery", names: names(DELTA_BATTERY_INPUTS), outputs: names(BATTERY_OUTPUTS) },
          }),
          choir: new RapidLibEngine({
            inputCount: DELTA_CHOIR_INPUTS.length,
            outputCount: settings.outputCount,
            inputs: { model: "delta choir", names: names(DELTA_CHOIR_INPUTS) },
          }),
        };
  /** The main model's outputs, the delta model's blended in when it has learnt and is active. */
  const run = (main: RapidLibEngine, layer: RapidLibEngine | undefined) => (input: readonly number[], deltaInputs: readonly number[] | undefined) =>
    blend(main.run(input), () => layer?.run(deltaInputs ?? []) ?? [], layer?.trained === true ? strengthOf(deltaInputs) : 0);
  return {
    ...named,
    choir,
    battery,
    delta,
    runBattery: run(battery, delta?.battery),
    runChoir: run(choir, delta?.choir),
    createMeasurer: () => {
      const measurer = new ChannelMeasurer(measurements, spikes, settings.brokenBatteries, choirMeasurements);
      const river = deltaSettings === undefined ? undefined : new Delta(deltaSettings, 1);
      return {
        measure(frame) {
          const snapshot = measurer.measure(frame);
          if (river === undefined) return snapshot;
          // A battery not sending neither leads nor is pulled, filled in or left out: its stand-in is not its own movement.
          const counted = snapshot.broken.map((broken) => !broken);
          return { ...snapshot, delta: river.update(frame.t, frame.channels, counted) };
        },
      };
    },
    createPlayedNotes: () => new PlayedNotes(played),
    batteryInputsOf: (perChannel, mv, ids, playedNotes, nowMs) =>
      perChannel.map((measured, channel) => [
        ...measured,
        ...playedNotes.inputs(ids[channel] ?? channel + 1, nowMs, mv[channel] ?? 0),
      ]),
    settleMs: Math.max(longestMemoryMs([...measurements, ...choirMeasurements]), spikes.thresholdMemoryMs),
  };
}
