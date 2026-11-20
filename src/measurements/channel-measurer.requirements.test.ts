// Requirement tests for ChannelMeasurer: each channel is measured on its own
// and against the others, with the board's activity and a fading spike
// strength; the group inputs summarise all channels; spike events say which
// channel spiked and how surely (both detections agreeing, or one).
import { describe, expect, it } from "vitest";
import { SECOND, type Frame } from "../signal/index.js";
import { ChannelMeasurer, channelInputCount, groupInputCount, type SpikeSettings } from "./channel-measurer.js";
import type { Measurement } from "./types.js";

const SPREAD: Measurement = { type: "spread", everyMs: 0, memoryMs: 2 * SECOND };
const SPIKES: SpikeSettings = {
  thresholdMemoryMs: 3 * SECOND,
  deviations: 3,
  confirmWithinMs: SECOND,
  unconfirmedStrength: 0.5,
  fadeMs: 2 * SECOND,
};

/** Frames 100 ms apart; channel 0 still at 550, channel 1 swinging ±1 around 560. */
function frames(count: number, extra: (i: number) => Partial<Frame> = () => ({})): Frame[] {
  return Array.from({ length: count }, (_, i) => ({
    t: i * 100,
    channels: [550, 560 + (i % 2 === 0 ? 1 : -1)],
    ...extra(i),
  }));
}
const run = (input: Frame[], measurements = [SPREAD]) => {
  const measurer = new ChannelMeasurer(measurements, SPIKES);
  return input.map((frame) => measurer.measure(frame));
};

describe("ChannelMeasurer", () => {
  it("has 2 inputs per measurement plus activity and spike for each channel, and 2 per measurement plus spike for the group", () => {
    expect(channelInputCount([SPREAD, SPREAD])).toBe(6);
    expect(groupInputCount([SPREAD, SPREAD])).toBe(5);
    const last = run(frames(5)).at(-1);
    expect(last?.perChannel.map((inputs) => inputs.length)).toEqual([4, 4]);
    expect(last?.group).toHaveLength(3);
  });

  it("measures each channel on its own, and against the average of the others", () => {
    const [still, swinging] = run(frames(100)).at(-1)?.perChannel ?? [];
    expect(still?.[0]).toBeCloseTo(0, 6); // own spread
    expect(swinging?.[0]).toBeCloseTo(1, 1);
    expect(still?.[1]).toBeCloseTo(-1, 1); // compared with the others: calmer
    expect(swinging?.[1]).toBeCloseTo(1, 1); // stirred-up
  });

  it("passes on each channel's board activity, 0 when there is none", () => {
    const withActivity = run(frames(3, () => ({ activity: [0.25, 0.75] }))).at(-1);
    expect(withActivity?.perChannel.map((inputs) => inputs[2])).toEqual([0.25, 0.75]);
    const without = run(frames(3)).at(-1);
    expect(without?.perChannel.map((inputs) => inputs[2])).toEqual([0, 0]);
  });

  it("summarises the group: each measurement's average and how far the channels differ", () => {
    const group = run(frames(100)).at(-1)?.group ?? [];
    expect(group[0]).toBeCloseTo(0.5, 1); // average spread of 0 and 1
    expect(group[1]).toBeCloseTo(0.5, 1); // the two differ by about 1: standard deviation 0.5
    expect(group[2]).toBe(0); // no spikes
  });

  describe("spikes", () => {
    /** Channel 0 jumps by 20 mV at reading 60; the board reports a spike on channel 0 at `boardAt`. */
    const spiking = (boardAt: number | undefined): Frame[] =>
      frames(100, (i) => ({
        channels: [550 + (i % 2) * 0.1 + (i === 60 ? 20 : 0), 560],
        spikes: [i === boardAt ? 1 : 0, 0],
      }));

    it("is a full-strength event when the board and our detection agree", () => {
      const snapshots = run(spiking(61));
      const events = snapshots.flatMap((snapshot, i) => snapshot.spikes.map((event) => ({ i, ...event })));
      expect(events).toEqual([{ i: 61, channel: 0, strength: 1 }]);
    });

    it("is a weaker event when only one of them sees it", () => {
      const onlyOurs = run(spiking(undefined)).flatMap((snapshot) => snapshot.spikes);
      expect(onlyOurs).toEqual([{ channel: 0, strength: 0.5 }]);
      const onlyBoard = run(spiking(30)).flatMap((snapshot) => snapshot.spikes);
      expect(onlyBoard).toEqual([
        { channel: 0, strength: 0.5 },
        { channel: 0, strength: 0.5 },
      ]);
    });

    it("detects nothing of its own until it has heard thresholdMemoryMs of signal, so it knows what normal is", () => {
      const early = frames(100, (i) => ({ channels: [550 + (i === 20 ? 20 : 0), 560] }));
      expect(run(early).flatMap((snapshot) => snapshot.spikes)).toEqual([]);
    });

    it("stays in the channel's inputs and the group's, fading to 0 over fadeMs", () => {
      const snapshots = run(spiking(61));
      const spikeInput = (i: number): number => snapshots[i]?.perChannel[0]?.[3] ?? NaN;
      expect(spikeInput(61)).toBe(1);
      expect(spikeInput(71)).toBeCloseTo(0.5, 6); // 1 s of the 2 s fade
      expect(spikeInput(81)).toBe(0);
      expect(snapshots[61]?.group[2]).toBe(0.5); // one of two channels at full strength
      expect(snapshots[61]?.perChannel[1]?.[3]).toBe(0);
    });
  });
});
