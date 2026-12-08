// ChannelMeasurer: measures every channel on its own and against the others,
// and the channels as a group, for learning engines that map each channel and
// the whole separately. Per channel: each measurement on that channel alone,
// the same minus the others' average, the board's activity, and the latest
// spike's strength and confidence, fading. Group: each measurement's average
// and spread across channels, the same for the choir measurements (measured
// on every channel, heard only by the group), and the average spike strength
// and confidence.
// Also reports spike events: strength from the size of the jump, confidence
// from whether the board's detection and ours agree. Broken channels (not
// sending) count like the others, or are left out ("leaveOut"). No config or I/O.
import type { Frame } from "../signal/index.js";
import { CrossingCounter, SpikeConfirmer } from "./calculations/index.js";
import { averageOf } from "./helpers.js";
import { Measurer } from "./measurer.js";
import { acrossChannels } from "./start-measurement.js";
import type { Measurement } from "./types.js";

export type SpikeSettings = {
  /** How far back "normal" is judged for our own spike detection. */
  thresholdMemoryMs: number;
  /** How many standard deviations above normal our detection needs. */
  deviations: number;
  /** A jump this many standard deviations above normal is strength 1; smaller ones scale down to 0. */
  fullStrengthDeviations: number;
  /** How close together the board's detection and ours must be to agree. */
  confirmWithinMs: number;
  /** Confidence (0-1) in a spike only one of them saw; one both saw is 1. */
  unconfirmedConfidence: number;
  /** How long a spike stays in the inputs, fading to 0. */
  fadeMs: number;
};

/** strength: how big the jump was, 0-1. confidence: 1 if both detections saw it, else unconfirmedConfidence. */
export type SpikeEvent = { channel: number; strength: number; confidence: number };

export type ChannelSnapshot = {
  /** Per channel: measurements alone, measurements minus the others' average, activity, spike strength, spike confidence. */
  perChannel: number[][];
  /** Each measurement's average across channels, then its spread across channels, the same for the choir measurements, then the average spike strength and confidence. */
  group: number[];
  /** Spikes decided at this frame. */
  spikes: SpikeEvent[];
  /** Channels not sending (from the frame); with "leaveOut" their perChannel inputs are stale and left out of everything else. */
  broken: boolean[];
};

/** An input's name, and its value when nothing is happening (still, steady, no spike). */
export type NamedInput = { name: string; neutral: number };

const nameOf = (measurement: Measurement, index: number): string => measurement.name ?? `measurement ${index + 1}`;
/** Its own `neutral` if set; otherwise scaled change puts "none" at 0.5, and everything else measures an amount, so none is 0. */
const neutralOf = (measurement: Measurement): number =>
  measurement.neutral ?? (measurement.scale !== undefined && measurement.type === "change" ? 0.5 : 0);
const SPIKE_INPUTS: NamedInput[] = [
  { name: "spike strength", neutral: 0 },
  { name: "spike confidence", neutral: 0 },
];

/** Each channel's inputs, in the order ChannelMeasurer gives them. */
export const channelInputs = (measurements: readonly Measurement[]): NamedInput[] => [
  ...measurements.map((measurement, i) => ({ name: nameOf(measurement, i), neutral: neutralOf(measurement) })),
  ...measurements.map((measurement, i) => ({ name: `${nameOf(measurement, i)} vs others`, neutral: 0 })),
  { name: "board activity", neutral: 0 },
  ...SPIKE_INPUTS,
];

const summaries = (measurements: readonly Measurement[], offset = 0): NamedInput[] => [
  ...measurements.map((measurement, i) => ({ name: `${nameOf(measurement, offset + i)} average`, neutral: neutralOf(measurement) })),
  ...measurements.map((measurement, i) => ({ name: `${nameOf(measurement, offset + i)} difference`, neutral: 0 })),
];

/** The group's inputs, in the order ChannelMeasurer gives them. @param choirMeasurements measured on every channel, heard only by the group. */
export const groupInputs = (measurements: readonly Measurement[], choirMeasurements: readonly Measurement[] = []): NamedInput[] => [
  ...summaries(measurements),
  ...summaries(choirMeasurements, measurements.length),
  ...SPIKE_INPUTS,
];

export const channelInputCount = (measurements: readonly Measurement[]): number => channelInputs(measurements).length;
export const groupInputCount = (measurements: readonly Measurement[], choirMeasurements: readonly Measurement[] = []): number =>
  groupInputs(measurements, choirMeasurements).length;

/** One channel's own measurer, spike detection, recent jump sizes and latest spike. */
type ChannelState = {
  measurer: Measurer;
  /** The choir measurements on this channel, and their latest values. */
  choir: Measurer;
  choirLatest: number[];
  detector: CrossingCounter;
  confirmer: SpikeConfirmer;
  /** Jumps (in standard deviations) over the last two confirmation windows, to size the spike decided now. */
  recentJumps: { atMs: number; deviations: number }[];
  spike: (SpikeEvent & { atMs: number }) | undefined;
  /** Its measurements as last measured, kept while it is left out. */
  latest: number[];
};

/** A spike's strength and confidence, fading linearly to 0 over fadeMs. */
const fade = (spike: SpikeEvent & { atMs: number }, timeMs: number, fadeMs: number) => {
  const left = Math.max(0, 1 - (timeMs - spike.atMs) / fadeMs);
  return { strength: spike.strength * left, confidence: spike.confidence * left };
};

const standardDeviationOf = (values: readonly number[]): number => {
  const average = averageOf(values);
  return Math.sqrt(averageOf(values.map((value) => (value - average) ** 2)));
};

export class ChannelMeasurer {
  private channels: ChannelState[] | undefined;
  private previousTimeMs: number | undefined;
  private firstTimeMs: number | undefined;

  /**
   * @param brokenBatteries "fillIn": a broken channel's filled-in value counts like any other;
   *   "leaveOut": it is not measured and is left out of the group and of every comparison.
   * @param choirMeasurements measured on every channel like `measurements`, but only summarised for the group.
   */
  constructor(
    readonly measurements: readonly Measurement[],
    private readonly spikeSettings: SpikeSettings,
    private readonly brokenBatteries: "fillIn" | "leaveOut" = "fillIn",
    readonly choirMeasurements: readonly Measurement[] = [],
  ) {}

  measure(frame: Frame): ChannelSnapshot {
    const { thresholdMemoryMs, deviations, fullStrengthDeviations, confirmWithinMs, unconfirmedConfidence, fadeMs } =
      this.spikeSettings;
    this.channels ??= frame.channels.map(() => ({
      measurer: new Measurer(this.measurements),
      choir: new Measurer(this.choirMeasurements),
      choirLatest: this.choirMeasurements.map(() => 0),
      // The window only matters for counting; detection needs just the latest crossing.
      detector: new CrossingCounter(thresholdMemoryMs, thresholdMemoryMs, deviations),
      confirmer: new SpikeConfirmer(confirmWithinMs, unconfirmedConfidence),
      recentJumps: [],
      spike: undefined,
      latest: this.measurements.map(() => 0),
    }));
    if (frame.channels.length !== this.channels.length) {
      throw new Error(`Frame has ${frame.channels.length} channels, expected ${this.channels.length}`);
    }
    const elapsedMs = this.previousTimeMs === undefined ? 0 : frame.t - this.previousTimeMs;
    this.previousTimeMs = frame.t;
    this.firstTimeMs ??= frame.t;
    // Our detection judges against "normal", which it only knows once it has heard that much signal.
    const detecting = frame.t - this.firstTimeMs >= thresholdMemoryMs;

    const broken = frame.channels.map((_, channel) => frame.broken?.[channel] ?? false);
    const leftOut = broken.map((isBroken) => isBroken && this.brokenBatteries === "leaveOut");
    // The channels everything is compared and summarised over (all of them, if every one is left out).
    const counted = leftOut.every(Boolean) ? leftOut.map(() => true) : leftOut.map((isLeftOut) => !isLeftOut);
    const countedOnly = <T>(values: readonly T[]): T[] => values.filter((_, channel) => counted[channel]);

    const spikes: SpikeEvent[] = [];
    const own = this.channels.map((state, channel) => {
      if (leftOut[channel]) return state.latest;
      const mv = frame.channels[channel] ?? 0;
      const values = state.measurer.measure({ t: frame.t, channels: [mv] });
      if (this.choirMeasurements.length > 0) state.choirLatest = state.choir.measure({ t: frame.t, channels: [mv] });
      state.detector.add(frame.t, elapsedMs, mv);
      const ours = detecting && state.detector.crossedOnLastAdd;
      // Sizes are only known once normal is known; before that a jump counts as 0.
      state.recentJumps.push({ atMs: frame.t, deviations: detecting ? state.detector.lastDeviations : 0 });
      while ((state.recentJumps[0]?.atMs ?? Infinity) < frame.t - 2 * confirmWithinMs) state.recentJumps.shift();
      const confidence = state.confirmer.add(frame.t, (frame.spikes?.[channel] ?? 0) > 0, ours);
      if (confidence !== undefined) {
        // The spike may have started up to a window before it was decided: take the biggest jump since.
        const biggest = Math.max(...state.recentJumps.map((jump) => jump.deviations));
        const event = { channel, strength: Math.min(1, biggest / fullStrengthDeviations), confidence };
        spikes.push(event);
        state.spike = { ...event, atMs: frame.t };
      }
      state.latest = values;
      return values;
    });
    const fading = this.channels.map(({ spike }) =>
      spike === undefined ? { strength: 0, confidence: 0 } : fade(spike, frame.t, fadeMs),
    );
    const spikeStrengths = fading.map(({ strength }) => strength);
    const spikeConfidences = fading.map(({ confidence }) => confidence);

    const perChannel = own.map((values, channel) => {
      const others = own.filter((_, other) => other !== channel && counted[other]);
      const comparedWithOthers = values.map((value, m) =>
        others.length === 0 ? 0 : value - acrossChannels(others.map((otherValues) => otherValues[m] ?? 0)),
      );
      return [
        ...values,
        ...comparedWithOthers,
        frame.activity?.[channel] ?? 0,
        spikeStrengths[channel] ?? 0,
        spikeConfidences[channel] ?? 0,
      ];
    });
    const byMeasurement = this.measurements.map((_, m) => countedOnly(own).map((values) => values[m] ?? 0));
    const choir = countedOnly(this.channels.map((state) => state.choirLatest));
    const byChoirMeasurement = this.choirMeasurements.map((_, m) => choir.map((values) => values[m] ?? 0));
    const group = [
      ...byMeasurement.map(acrossChannels),
      ...byMeasurement.map(standardDeviationOf),
      ...byChoirMeasurement.map(acrossChannels),
      ...byChoirMeasurement.map(standardDeviationOf),
      acrossChannels(countedOnly(spikeStrengths)),
      acrossChannels(countedOnly(spikeConfidences)),
    ];
    return { perChannel, group, spikes, broken };
  }
}
