// Tests for the feature extractor against synthetic inputs with known answers:
// flat line, rising/falling ramp, periodic spike train, delayed sinusoid
// (travel), a nominal large depolarisation (eventPhase)

import { describe, expect, it } from "vitest";
import { N_FEATURES } from "../constants.js";
import { FeatureExtractor } from "./extractor.js";
import {
  FEATURE_NAMES,
  type FeatureOptionsInput,
  type FeatureVector,
  type RawFeatures,
} from "./types.js";
import { HOUR, MINUTE, MossSimulator, SECOND } from "../signal/index.js";

type Step = { t: number; out: FeatureVector; raw: RawFeatures };

function run(
  fromMs: number,
  toMs: number,
  stepMs: number,
  channelsAt: (t: number) => number[],
  options: FeatureOptionsInput = {},
): Step[] {
  const fx = new FeatureExtractor(options);
  const steps: Step[] = [];
  for (let t = fromMs; t < toMs; t += stepMs) {
    const out = fx.extractFeatures({ t, channels: channelsAt(t) });
    steps.push({ t, out, raw: fx.raw });
  }
  return steps;
}

const last = (steps: Step[]): Step => {
  const s = steps.at(-1);
  if (s === undefined) throw new Error("no steps");
  return s;
};

const four = (v: number): number[] => [v, v, v, v];

describe("shape", () => {
  it("has N_FEATURES named features", () => {
    expect(FEATURE_NAMES).toHaveLength(N_FEATURES);
    expect(last(run(0, MINUTE, SECOND, () => four(0))).out).toHaveLength(
      N_FEATURES,
    );
  });

  it("fails loudly on a changed channel count or non-increasing time", () => {
    const fx = new FeatureExtractor();
    fx.extractFeatures({ t: 0, channels: four(0) });
    expect(() => fx.extractFeatures({ t: 1000, channels: [0, 0] })).toThrow(
      /expected 4/,
    );
    expect(() => fx.extractFeatures({ t: 0, channels: four(0) })).toThrow(
      /must increase/,
    );
    expect(() =>
      fx.extractFeatures({ t: 2000, channels: [0, NaN, 0, 0] }),
    ).toThrow(/non-finite/);
  });
});

describe("flat line", () => {
  it("gives zero raw features and the neutral vector", () => {
    const s = last(run(0, 2 * HOUR, MINUTE, () => four(3)));
    expect(s.raw).toEqual({
      level: 0,
      slope: 0,
      activity: 0,
      spikeRate: 0,
      travel: 0,
      eventPhase: 0,
    });
    expect(s.out).toEqual([0.5, 0.5, 0, 0, 0.5, 0]);
  });
});

describe("ramp", () => {
  const sPerHour = 1;
  const ramp = (sign: number) => (t: number) =>
    four((sign * sPerHour * t) / HOUR);

  it("measures slope, activity and level with their known values", () => {
    const s = last(run(0, 6 * HOUR, MINUTE, ramp(1)));
    expect(s.raw.slope).toBeCloseTo(sPerHour, 2);
    // EW SD of a ramp is slope × time constant.
    expect(s.raw.activity / (sPerHour * (5 / 60))).toBeCloseTo(1, 2);
    // Level against a 24 h EMA baseline: s·τ·(1 − e^(−t/τ)).
    expect(s.raw.level / (sPerHour * 24 * (1 - Math.exp(-6 / 24)))).toBeCloseTo(
      1,
      2,
    );
    expect(s.raw.spikeRate).toBe(0);
    expect(s.raw.travel).toBe(0);
    expect(s.raw.eventPhase).toBe(0);
    expect(s.out[0]).toBe(1);
    expect(s.out[1]).toBe(1);
    expect(s.out[4]).toBe(0.5);
    expect(s.out[5]).toBe(0);
  });

  it("gives negative slope and slope feature 0 when falling", () => {
    const s = last(run(0, 6 * HOUR, MINUTE, ramp(-1)));
    expect(s.raw.slope).toBeCloseTo(-sPerHour, 2);
    expect(s.out[1]).toBe(0);
  });
});

describe("spike train", () => {
  // 1 mV single-sample spikes every 30 s on a 0 mV baseline, sampled at 1 Hz.
  const spikes = (t: number) => four(t % (30 * SECOND) === 15 * SECOND ? 1 : 0);
  const steps = run(0, 20 * MINUTE, SECOND, spikes);
  const s = last(steps);

  it("counts exactly 2 crossings per minute", () => {
    expect(s.raw.spikeRate).toBe(2);
    expect(s.out[3]).toBe(1);
  });

  it("has activity near the SD of the pulse train and no slope or event", () => {
    const p = 1 / 30;
    expect(s.raw.activity).toBeGreaterThan(0.75 * Math.sqrt(p * (1 - p)));
    expect(s.raw.activity).toBeLessThan(1.25 * Math.sqrt(p * (1 - p)));
    expect(Math.abs(s.raw.slope)).toBeLessThan(0.05);
    expect(s.raw.eventPhase).toBe(0);
  });
});

describe("travel", () => {
  const periodMs = 4 * HOUR;
  const wave = (lagPerChannelMs: number) => (t: number) =>
    [0, 1, 2, 3].map(
      (k) => 2 * Math.sin((2 * Math.PI * (t - k * lagPerChannelMs)) / periodMs),
    );

  it("reads a 30 min lag per channel towards higher channels as +1/3 of max lag", () => {
    const s = last(run(0, 8 * HOUR, MINUTE, wave(30 * MINUTE)));
    expect(s.raw.travel).toBeCloseTo(1 / 3, 9);
    expect(s.out[4]).toBe(1);
  });

  it("reads the reverse direction as negative", () => {
    const s = last(run(0, 8 * HOUR, MINUTE, wave(-30 * MINUTE)));
    expect(s.raw.travel).toBeCloseTo(-1 / 3, 9);
    expect(s.out[4]).toBe(0);
  });

  it("reads identical channels as no travel", () => {
    const s = last(run(0, 8 * HOUR, MINUTE, wave(0)));
    expect(s.raw.travel).toBe(0);
    expect(s.out[4]).toBe(0.5);
  });
});

describe("eventPhase", () => {
  const onset = 2 * HOUR;
  const [rise, fall, refractory] = [6.2 * HOUR, 1.3 * HOUR, 2.8 * HOUR];
  const ease = (u: number) => (1 - Math.cos(Math.PI * u)) / 2;
  const depol = (t: number): number[] => {
    const s = t - onset;
    if (s < 0 || s >= rise + fall + refractory) return [0];
    if (s < rise) return [30 * ease(s / rise)];
    if (s < rise + fall) return [30 - 61 * ease((s - rise) / fall)];
    return [-31 * (1 - ease((s - rise - fall) / refractory))];
  };
  const steps = run(0, 16 * HOUR, MINUTE, depol);
  const at = (t: number): Step => {
    const s = steps.find((x) => x.t === Math.round(t / MINUTE) * MINUTE);
    if (s === undefined) throw new Error(`no step at ${t}`);
    return s;
  };

  // Nominal landmarks: detection at +10 mV is 2.43 h after onset; phase then
  // spans the remaining 7.87 h, reaching 0.479 at the peak and 0.644 at the trough.
  const lead = (rise * Math.acos(1 / 3)) / Math.PI;
  const span = rise - lead + fall + refractory;
  const phaseAtPeak = (rise - lead) / span;
  const phaseAtTrough = phaseAtPeak + fall / span;

  it("is 0 before the event is detected and after it ends", () => {
    expect(
      steps
        .filter((s) => s.t < onset + lead - MINUTE)
        .every((s) => s.out[5] === 0),
    ).toBe(true);
    expect(
      steps
        .filter((s) => s.t >= onset + rise + fall + refractory)
        .every((s) => s.out[5] === 0),
    ).toBe(true);
  });

  it("passes the peak, trough and mid-refractory landmarks", () => {
    // The baseline creeps up during the pre-detection rise, so detection is a few minutes late.
    expect(Math.abs((at(onset + rise).out[5] ?? NaN) - phaseAtPeak)).toBeLessThan(
      0.01,
    );
    expect(Math.abs(at(onset + rise).raw.level - 30)).toBeLessThan(0.5);
    expect(at(onset + rise + fall).out[5]).toBeCloseTo(phaseAtTrough, 2);
    expect(at(onset + rise + fall + 1.5 * HOUR).out[5]).toBeCloseTo(
      phaseAtTrough + (1 - phaseAtTrough) * (1.5 / 2.8),
      2,
    );
    expect(
      at(onset + rise + fall + refractory - MINUTE).out[5],
    ).toBeGreaterThan(0.99);
  });

  it("never decreases during the event", () => {
    const during = steps.filter(
      (s) => s.t >= onset + lead && s.t < onset + rise + fall + refractory,
    );
    for (let i = 1; i < during.length; i++) {
      expect(during[i]?.out[5]).toBeGreaterThanOrEqual(
        during[i - 1]?.out[5] ?? 0,
      );
    }
  });
});

describe("simulator input", () => {
  it("keeps every feature in 0–1 over a simulated day and sees the depolarisation", () => {
    const sim = new MossSimulator({ seed: 5 });
    const steps = run(0, 24 * HOUR, MINUTE, (t) => sim.sampleAt(t));
    const values = steps.flatMap((s) => s.out);
    expect(values.every((v) => Number.isFinite(v) && v >= 0 && v <= 1)).toBe(
      true,
    );
    expect(Math.max(...steps.map((s) => s.out[5]))).toBeGreaterThan(0.5);
  });
});
