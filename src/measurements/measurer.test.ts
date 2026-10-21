// Requirement tests for Measurer: one number per measurement in list order,
// loud failures on bad frames and bad settings, and known answers for the
// moss measurements on synthetic inputs: flat line, rising/falling ramp,
// periodic spike train, delayed sinusoid (lag), a nominal large
// depolarisation (eventPhase), and a simulated day staying within 0-1.
import { describe, expect, it } from "vitest";
import { HOUR, MINUTE, MossSimulator, SECOND } from "../signal/index.js";
import { MEASUREMENTS, MOSS, MOSS_SLOW_MEASUREMENTS, N_MEASUREMENTS } from "../test-support/fixed-constants.js";
import { Measurer } from "./measurer.js";
import type { Measurement } from "./types.js";

type Step = { t: number; out: number[]; raw: number[] };

function run(
  fromMs: number,
  toMs: number,
  stepMs: number,
  channelsAt: (t: number) => number[],
  measurements: readonly Measurement[] = MOSS_SLOW_MEASUREMENTS,
): Step[] {
  const measurer = new Measurer(measurements);
  const steps: Step[] = [];
  for (let t = fromMs; t < toMs; t += stepMs) {
    const out = measurer.measure({ t, channels: channelsAt(t) });
    steps.push({ t, out, raw: measurer.raw });
  }
  return steps;
}

const last = (steps: Step[]): Step => {
  const step = steps.at(-1);
  if (step === undefined) throw new Error("no steps");
  return step;
};

const four = (value: number): number[] => [value, value, value, value];

describe("follows its measurement list", () => {
  it("uses the configured MEASUREMENTS by default, one number per entry", () => {
    expect(new Measurer().measurements).toBe(MEASUREMENTS);
    expect(last(run(0, MINUTE, SECOND, () => four(0), MEASUREMENTS)).out).toHaveLength(N_MEASUREMENTS);
  });

  it("gives the numbers in list order", () => {
    const list = MOSS_SLOW_MEASUREMENTS.slice(1, 4);
    const forwards = last(run(0, HOUR, MINUTE, (t) => four(t / HOUR), list)).raw;
    const backwards = last(run(0, HOUR, MINUTE, (t) => four(t / HOUR), [...list].reverse())).raw;
    expect(backwards).toEqual([...forwards].reverse());
  });

  it("passes an unscaled measurement on in its own units", () => {
    const unscaled: Measurement = { type: "change", everyMs: SECOND, shortMemoryMs: 5 * MINUTE, longMemoryMs: 20 * MINUTE };
    const step = last(run(0, 6 * HOUR, MINUTE, (t) => four((3 * t) / HOUR), [unscaled]));
    expect(step.out[0]).toBeCloseTo(3, 2);
    expect(step.out).toEqual(step.raw);
  });
});

describe("fails loudly", () => {
  it("on a changed channel count, non-increasing time or non-finite values", () => {
    const measurer = new Measurer();
    measurer.measure({ t: 0, channels: four(0) });
    expect(() => measurer.measure({ t: 1000, channels: [0, 0] })).toThrow(/expected 4/);
    expect(() => measurer.measure({ t: 0, channels: four(0) })).toThrow(/must increase/);
    expect(() => measurer.measure({ t: 2000, channels: [0, NaN, 0, 0] })).toThrow(/non-finite/);
  });

  it("at start-up on an empty list or an unusable setting, naming the setting", () => {
    expect(() => new Measurer([])).toThrow(/empty/);
    const change: Measurement = { type: "change", everyMs: SECOND, shortMemoryMs: MINUTE, longMemoryMs: MINUTE };
    expect(() => new Measurer([MOSS_SLOW_MEASUREMENTS[0] as Measurement, change])).toThrow(
      /MEASUREMENTS\[1\]\.longMemoryMs must be greater than shortMemoryMs/,
    );
    const negative: Measurement = { type: "spread", everyMs: -1, memoryMs: MINUTE };
    expect(() => new Measurer([negative])).toThrow(/MEASUREMENTS\[0\]\.everyMs must be 0 or more/);
    const badScale: Measurement = { type: "spread", everyMs: 0, memoryMs: MINUTE, scale: { overMs: 0, minimumRange: 1 } };
    expect(() => new Measurer([badScale])).toThrow(/MEASUREMENTS\[0\]\.scale\.overMs/);
  });
});

describe("flat line", () => {
  it("gives zero raw values and the neutral scaled values", () => {
    const step = last(run(0, 2 * HOUR, MINUTE, () => four(3)));
    expect(step.raw).toEqual([0, 0, 0, 0, 0, 0]);
    expect(step.out).toEqual([0.5, 0.5, 0, 0, 0.5, 0]);
  });
});

describe("ramp", () => {
  const mvPerHour = 1;
  const ramp = (sign: number) => (t: number) => four((sign * mvPerHour * t) / HOUR);

  it("measures change, spread and height above baseline with their known values", () => {
    const { raw, out } = last(run(0, 6 * HOUR, MINUTE, ramp(1)));
    expect(raw[MOSS.change]).toBeCloseTo(mvPerHour, 2);
    // The spread of a steady ramp is its rate × the memory (5 minutes).
    expect((raw[MOSS.spread] ?? NaN) / (mvPerHour * (5 / 60))).toBeCloseTo(1, 2);
    // Against a baseline averaging over 24 h: rate × 24 h × (1 − e^(−6/24)).
    expect((raw[MOSS.aboveBaseline] ?? NaN) / (mvPerHour * 24 * (1 - Math.exp(-6 / 24)))).toBeCloseTo(1, 2);
    expect(raw[MOSS.crossings]).toBe(0);
    expect(raw[MOSS.lag]).toBe(0);
    expect(raw[MOSS.eventPhase]).toBe(0);
    expect(out[MOSS.aboveBaseline]).toBe(1);
    expect(out[MOSS.change]).toBe(1);
    expect(out[MOSS.lag]).toBe(0.5);
    expect(out[MOSS.eventPhase]).toBe(0);
  });

  it("gives a negative change, scaled to 0, when falling", () => {
    const { raw, out } = last(run(0, 6 * HOUR, MINUTE, ramp(-1)));
    expect(raw[MOSS.change]).toBeCloseTo(-mvPerHour, 2);
    expect(out[MOSS.change]).toBe(0);
  });
});

describe("spike train", () => {
  // 1 mV single-reading spikes every 30 s on a 0 mV baseline, read once a second.
  const spikes = (t: number) => four(t % (30 * SECOND) === 15 * SECOND ? 1 : 0);
  const { raw, out } = last(run(0, 20 * MINUTE, SECOND, spikes));

  it("counts exactly 2 crossings per minute", () => {
    expect(raw[MOSS.crossings]).toBeCloseTo(2 / 60, 12);
    expect(out[MOSS.crossings]).toBe(1);
  });

  it("has spread near the standard deviation of the pulse train, and no change or event", () => {
    const share = 1 / 30;
    expect(raw[MOSS.spread]).toBeGreaterThan(0.75 * Math.sqrt(share * (1 - share)));
    expect(raw[MOSS.spread]).toBeLessThan(1.25 * Math.sqrt(share * (1 - share)));
    expect(Math.abs(raw[MOSS.change] ?? NaN)).toBeLessThan(0.05);
    expect(raw[MOSS.eventPhase]).toBe(0);
  });
});

describe("lag", () => {
  const periodMs = 4 * HOUR;
  const wave = (lagPerChannelMs: number) => (t: number) =>
    [0, 1, 2, 3].map((channel) => 2 * Math.sin((2 * Math.PI * (t - channel * lagPerChannelMs)) / periodMs));

  it("reads a 30 min delay per channel towards higher channels as +1/3 of the longest delay", () => {
    const { raw, out } = last(run(0, 8 * HOUR, MINUTE, wave(30 * MINUTE)));
    expect(raw[MOSS.lag]).toBeCloseTo(1 / 3, 9);
    expect(out[MOSS.lag]).toBe(1);
  });

  it("reads the reverse direction as negative", () => {
    const { raw, out } = last(run(0, 8 * HOUR, MINUTE, wave(-30 * MINUTE)));
    expect(raw[MOSS.lag]).toBeCloseTo(-1 / 3, 9);
    expect(out[MOSS.lag]).toBe(0);
  });

  it("reads identical channels as no delay", () => {
    const { raw, out } = last(run(0, 8 * HOUR, MINUTE, wave(0)));
    expect(raw[MOSS.lag]).toBe(0);
    expect(out[MOSS.lag]).toBe(0.5);
  });
});

describe("eventPhase", () => {
  const onset = 2 * HOUR;
  const [rise, fall, refractory] = [6.2 * HOUR, 1.3 * HOUR, 2.8 * HOUR];
  const ease = (fraction: number) => (1 - Math.cos(Math.PI * fraction)) / 2;
  const depolarisation = (t: number): number[] => {
    const since = t - onset;
    if (since < 0 || since >= rise + fall + refractory) return [0];
    if (since < rise) return [30 * ease(since / rise)];
    if (since < rise + fall) return [30 - 61 * ease((since - rise) / fall)];
    return [-31 * (1 - ease((since - rise - fall) / refractory))];
  };
  const steps = run(0, 16 * HOUR, MINUTE, depolarisation);
  const phase = (step: Step | undefined) => step?.out[MOSS.eventPhase] ?? NaN;
  const at = (t: number): Step => {
    const step = steps.find((candidate) => candidate.t === Math.round(t / MINUTE) * MINUTE);
    if (step === undefined) throw new Error(`no step at ${t}`);
    return step;
  };

  // Nominal landmarks: detection at +10 mV is 2.43 h after onset; phase then
  // spans the remaining 7.87 h, reaching 0.479 at the peak and 0.644 at the trough.
  const lead = (rise * Math.acos(1 / 3)) / Math.PI;
  const span = rise - lead + fall + refractory;
  const phaseAtPeak = (rise - lead) / span;
  const phaseAtTrough = phaseAtPeak + fall / span;

  it("is 0 before the event is detected and after it ends", () => {
    expect(steps.filter((step) => step.t < onset + lead - MINUTE).every((step) => phase(step) === 0)).toBe(true);
    expect(steps.filter((step) => step.t >= onset + rise + fall + refractory).every((step) => phase(step) === 0)).toBe(true);
  });

  it("passes the peak, trough and mid-recovery landmarks", () => {
    // The baseline creeps up during the rise before detection, so detection is a few minutes late.
    expect(Math.abs(phase(at(onset + rise)) - phaseAtPeak)).toBeLessThan(0.01);
    expect(Math.abs((at(onset + rise).raw[MOSS.aboveBaseline] ?? NaN) - 30)).toBeLessThan(0.5);
    expect(phase(at(onset + rise + fall))).toBeCloseTo(phaseAtTrough, 2);
    expect(phase(at(onset + rise + fall + 1.5 * HOUR))).toBeCloseTo(phaseAtTrough + (1 - phaseAtTrough) * (1.5 / 2.8), 2);
    expect(phase(at(onset + rise + fall + refractory - MINUTE))).toBeGreaterThan(0.99);
  });

  it("never decreases during the event", () => {
    const during = steps.filter((step) => step.t >= onset + lead && step.t < onset + rise + fall + refractory);
    for (let index = 1; index < during.length; index++) {
      expect(phase(during[index])).toBeGreaterThanOrEqual(phase(during[index - 1]));
    }
  });
});

describe("simulator input", () => {
  it("keeps every scaled measurement in 0-1 over a simulated day and sees the depolarisation", () => {
    const simulator = new MossSimulator({ seed: 5 });
    const steps = run(0, 24 * HOUR, MINUTE, (t) => simulator.sampleAt(t));
    const values = steps.flatMap((step) => step.out);
    expect(values.every((value) => Number.isFinite(value) && value >= 0 && value <= 1)).toBe(true);
    expect(Math.max(...steps.map((step) => step.out[MOSS.eventPhase] ?? NaN))).toBeGreaterThan(0.5);
  });
});
