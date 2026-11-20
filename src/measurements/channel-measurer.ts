// ChannelMeasurer: measures every channel on its own and against the others,
// and the channels as a group, for learning engines that map each channel and
// the whole separately. Per channel: each measurement on that channel alone,
// the same minus the others' average, the board's activity, and a fading spike
// strength. Group: each measurement's average and spread across channels, and
// the average spike strength. Also reports spike events, confirmed when the
// board's detection and ours agree. Is handed its settings; no config or I/O.
import type { Frame } from "../signal/index.js";
import { CrossingCounter, SpikeConfirmer } from "./calculations/index.js";
import { averageOf } from "./helpers.js";
import { Measurer } from "./measurer.js";
import type { Measurement } from "./types.js";

export type SpikeSettings = {
  /** How far back "normal" is judged for our own spike detection. */
  thresholdMemoryMs: number;
  /** How many standard deviations above normal our detection needs. */
  deviations: number;
  /** How close together the board's detection and ours must be to agree. */
  confirmWithinMs: number;
  /** Strength (0-1) of a spike only one of them saw; one both saw is 1. */
  unconfirmedStrength: number;
  /** How long a spike stays in the inputs, fading to 0. */
  fadeMs: number;
};

export type SpikeEvent = { channel: number; strength: number };

export type ChannelSnapshot = {
  /** Per channel: measurements alone, measurements minus the others' average, activity, spike strength. */
  perChannel: number[][];
  /** Each measurement's average across channels, then its spread across channels, then the average spike strength. */
  group: number[];
  /** Spikes decided at this frame. */
  spikes: SpikeEvent[];
};

export const channelInputCount = (measurements: readonly Measurement[]): number => 2 * measurements.length + 2;
export const groupInputCount = (measurements: readonly Measurement[]): number => 2 * measurements.length + 1;

/** One channel's own measurer, spike detection and latest spike. */
type ChannelState = {
  measurer: Measurer;
  detector: CrossingCounter;
  confirmer: SpikeConfirmer;
  spike: { strength: number; atMs: number } | undefined;
};

const standardDeviationOf = (values: readonly number[]): number => {
  const average = averageOf(values);
  return Math.sqrt(averageOf(values.map((value) => (value - average) ** 2)));
};

export class ChannelMeasurer {
  private channels: ChannelState[] | undefined;
  private previousTimeMs: number | undefined;
  private firstTimeMs: number | undefined;

  constructor(
    readonly measurements: readonly Measurement[],
    private readonly spikeSettings: SpikeSettings,
  ) {}

  measure(frame: Frame): ChannelSnapshot {
    const { thresholdMemoryMs, deviations, confirmWithinMs, unconfirmedStrength, fadeMs } = this.spikeSettings;
    this.channels ??= frame.channels.map(() => ({
      measurer: new Measurer(this.measurements),
      // The window only matters for counting; detection needs just the latest crossing.
      detector: new CrossingCounter(thresholdMemoryMs, thresholdMemoryMs, deviations),
      confirmer: new SpikeConfirmer(confirmWithinMs, unconfirmedStrength),
      spike: undefined,
    }));
    if (frame.channels.length !== this.channels.length) {
      throw new Error(`Frame has ${frame.channels.length} channels, expected ${this.channels.length}`);
    }
    const elapsedMs = this.previousTimeMs === undefined ? 0 : frame.t - this.previousTimeMs;
    this.previousTimeMs = frame.t;
    this.firstTimeMs ??= frame.t;
    // Our detection judges against "normal", which it only knows once it has heard that much signal.
    const detecting = frame.t - this.firstTimeMs >= thresholdMemoryMs;

    const spikes: SpikeEvent[] = [];
    const own = this.channels.map((state, channel) => {
      const mv = frame.channels[channel] ?? 0;
      const values = state.measurer.measure({ t: frame.t, channels: [mv] });
      state.detector.add(frame.t, elapsedMs, mv);
      const ours = detecting && state.detector.crossedOnLastAdd;
      const strength = state.confirmer.add(frame.t, (frame.spikes?.[channel] ?? 0) > 0, ours);
      if (strength !== undefined) {
        spikes.push({ channel, strength });
        state.spike = { strength, atMs: frame.t };
      }
      return values;
    });
    const spikeStrengths = this.channels.map(({ spike }) =>
      spike === undefined ? 0 : spike.strength * Math.max(0, 1 - (frame.t - spike.atMs) / fadeMs),
    );

    const perChannel = own.map((values, channel) => {
      const others = own.filter((_, other) => other !== channel);
      const comparedWithOthers = values.map((value, m) =>
        others.length === 0 ? 0 : value - averageOf(others.map((otherValues) => otherValues[m] ?? 0)),
      );
      return [...values, ...comparedWithOthers, frame.activity?.[channel] ?? 0, spikeStrengths[channel] ?? 0];
    });
    const byMeasurement = this.measurements.map((_, m) => own.map((values) => values[m] ?? 0));
    const group = [...byMeasurement.map(averageOf), ...byMeasurement.map(standardDeviationOf), averageOf(spikeStrengths)];
    return { perChannel, group, spikes };
  }
}
