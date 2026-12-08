// Requirement tests for ChannelMeasurer: each channel is measured on its own
// and against the others, with the board's activity and a fading spike
// strength and confidence; the group inputs summarise all channels; spike
// events say which channel spiked, how big (0-1) and how surely (both
// detections agreeing, or one).
import { describe, expect, it } from "vitest";
import { SECOND, type Frame } from "../signal/index.js";
import {
  ChannelMeasurer,
  channelInputCount,
  channelInputs,
  groupInputCount,
  groupInputs,
  type SpikeSettings,
} from "./channel-measurer.js";
import type { Measurement } from "./types.js";

const SPREAD: Measurement = { type: "spread", everyMs: 0, memoryMs: 2 * SECOND };
const SPIKES: SpikeSettings = {
  thresholdMemoryMs: 3 * SECOND,
  deviations: 3,
  fullStrengthDeviations: 8,
  confirmWithinMs: SECOND,
  unconfirmedConfidence: 0.5,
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
  it("has 2 inputs per measurement plus activity, spike strength and confidence per channel; 2 per measurement plus spike strength and confidence for the group", () => {
    expect(channelInputCount([SPREAD, SPREAD])).toBe(7);
    expect(groupInputCount([SPREAD, SPREAD])).toBe(6);
    const last = run(frames(5)).at(-1);
    expect(last?.perChannel.map((inputs) => inputs.length)).toEqual([5, 5]);
    expect(last?.group).toHaveLength(4);
  });

  it("names every input in order, with a neutral (at rest) value for each, from the measurements' names", () => {
    const named: Measurement[] = [
      { ...SPREAD, name: "stirred up now" },
      { type: "change", everyMs: 0, shortMemoryMs: 1, longMemoryMs: 2, scale: { overMs: 10, minimumRange: 1 }, name: "drifting" },
    ];
    expect(channelInputs(named)).toEqual([
      { name: "stirred up now", neutral: 0 },
      { name: "drifting", neutral: 0.5 }, // scaled change: 0.5 is steady
      { name: "stirred up now vs others", neutral: 0 },
      { name: "drifting vs others", neutral: 0 },
      { name: "board activity", neutral: 0 },
      { name: "spike strength", neutral: 0 },
      { name: "spike confidence", neutral: 0 },
    ]);
    expect(groupInputs(named).map((input) => input.name)).toEqual([
      "stirred up now average",
      "drifting average",
      "stirred up now difference",
      "drifting difference",
      "spike strength",
      "spike confidence",
    ]);
    expect(groupInputs(named)[1]?.neutral).toBe(0.5);
    expect(channelInputs([SPREAD])[0]?.name).toBe("measurement 1"); // unnamed
  });

  it("measures every channel by the choir's measurements too, but hands them only to the group: their average and difference", () => {
    const health: Measurement = { type: "level", everyMs: 0, memoryMs: 100, name: "health level", neutral: 0.46 };
    const last = new ChannelMeasurer([SPREAD], SPIKES, "fillIn", [health]).measure(frames(1)[0] as Frame);
    expect(last.perChannel.map((inputs) => inputs.length)).toEqual([5, 5]); // the batteries' inputs are unchanged
    expect(groupInputs([SPREAD], [health])).toEqual([
      { name: "measurement 1 average", neutral: 0 },
      { name: "measurement 1 difference", neutral: 0 },
      { name: "health level average", neutral: 0.46 },
      { name: "health level difference", neutral: 0 },
      { name: "spike strength", neutral: 0 },
      { name: "spike confidence", neutral: 0 },
    ]);
    expect(last.group[2]).toBeCloseTo((550 + 561) / 2, 6); // their average
    expect(last.group[3]).toBeCloseTo(5.5, 6); // how far they differ (standard deviation)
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
    expect(group.slice(2)).toEqual([0, 0]); // no spikes
  });

  describe("broken channels (not sending)", () => {
    /** Channel 0 still, channel 1 swinging ±1, channel 2 broken (its filled-in value is flat). */
    const withBroken = (count: number): Frame[] =>
      frames(count, (i) => ({ channels: [550, 560 + (i % 2 === 0 ? 1 : -1), 555], broken: [false, false, true] }));
    const last = (brokenBatteries: "fillIn" | "leaveOut") => {
      const measurer = new ChannelMeasurer([SPREAD], SPIKES, brokenBatteries);
      return withBroken(100).map((frame) => measurer.measure(frame)).at(-1);
    };

    it("with fillIn, counts a broken channel's filled-in value like any other", () => {
      const snapshot = last("fillIn");
      expect(snapshot?.group[0]).toBeCloseTo(1 / 3, 1); // average spread of 0, 1 and 0
      expect(snapshot?.perChannel[0]?.[1]).toBeCloseTo(-0.5, 1); // 0 against the average of 1 and 0
      expect(snapshot?.broken).toEqual([false, false, true]);
    });

    it("with leaveOut, leaves a broken channel out of the group and of every comparison with the others", () => {
      const snapshot = last("leaveOut");
      expect(snapshot?.group[0]).toBeCloseTo(0.5, 1); // average spread of 0 and 1 only
      expect(snapshot?.group[1]).toBeCloseTo(0.5, 1); // the two working channels differ by about 1
      expect(snapshot?.perChannel[0]?.[1]).toBeCloseTo(-1, 1); // 0 against channel 1 alone
      expect(snapshot?.broken).toEqual([false, false, true]);
    });
  });

  describe("spikes", () => {
    /**
     * Channel 0 swings ±1 mV around 550 (one standard deviation is about 1 mV)
     * and jumps by `jumpMv` at reading 60; the board reports a spike on
     * channel 0 at `boardAt`.
     */
    const spiking = (boardAt: number | undefined, jumpMv = 4): Frame[] =>
      frames(100, (i) => ({
        channels: [550 + (i % 2 === 0 ? 1 : -1) + (i === 60 ? jumpMv : 0), 560],
        spikes: [i === boardAt ? 1 : 0, 0],
      }));
    const eventsOf = (input: Frame[]) => run(input).flatMap((snapshot, i) => snapshot.spikes.map((event) => ({ i, ...event })));

    it("has full confidence when the board and our detection agree", () => {
      const [event, ...rest] = eventsOf(spiking(61));
      expect(rest).toEqual([]);
      expect(event).toMatchObject({ i: 61, channel: 0, confidence: 1 });
    });

    it("has unconfirmedConfidence when only one of them sees it", () => {
      expect(eventsOf(spiking(undefined)).map((event) => event.confidence)).toEqual([0.5]);
      expect(eventsOf(spiking(30, 0)).map((event) => event.confidence)).toEqual([0.5]);
    });

    it("gives strength from the size of the jump, 0-1, reaching 1 at fullStrengthDeviations", () => {
      // Reading 60 is a +1 swing, so a jump of 3 is about 4 standard deviations and 7 about 8; full strength is 8.
      expect(eventsOf(spiking(61, 3))[0]?.strength).toBeCloseTo(0.5, 1);
      expect(eventsOf(spiking(61, 7))[0]?.strength).toBeCloseTo(1, 1);
      expect(eventsOf(spiking(61, 30))[0]?.strength).toBe(1);
      // The board saw a spike the signal barely shows: a weak one.
      expect(eventsOf(spiking(30, 0))[0]?.strength).toBeLessThan(0.2);
    });

    it("detects nothing of its own until it has heard thresholdMemoryMs of signal, so it knows what normal is", () => {
      const early = frames(100, (i) => ({ channels: [550 + (i === 20 ? 20 : 0), 560] }));
      expect(run(early).flatMap((snapshot) => snapshot.spikes)).toEqual([]);
    });

    it("keeps strength and confidence in the channel's inputs and the group's, fading to 0 over fadeMs", () => {
      const snapshots = run(spiking(61, 8));
      const inputs = (i: number): number[] => snapshots[i]?.perChannel[0]?.slice(3) ?? [];
      const strength = snapshots[61]?.spikes[0]?.strength ?? NaN;
      expect(inputs(61)).toEqual([strength, 1]);
      expect(inputs(71)[0]).toBeCloseTo(strength / 2, 6); // 1 s of the 2 s fade
      expect(inputs(71)[1]).toBeCloseTo(0.5, 6);
      expect(inputs(81)).toEqual([0, 0]);
      expect(snapshots[61]?.group.slice(2)).toEqual([strength / 2, 0.5]); // averaged with the quiet channel
      expect(snapshots[61]?.perChannel[1]?.slice(3)).toEqual([0, 0]);
    });
  });
});
