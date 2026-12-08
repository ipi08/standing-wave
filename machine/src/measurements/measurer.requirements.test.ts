// Requirement tests for Measurer: one number per measurement in list order,
// loud failures on bad frames, and known answers for the
// slow measurements on synthetic inputs: flat line, rising/falling ramp,
// periodic spike train, and a simulated day staying within 0-1.
import { describe, expect, it } from "vitest";
import { HOUR, MINUTE, BatterySimulator, SECOND } from "../signal/index.js";
import { POSITION, SLOW_MEASUREMENTS } from "../test-fixtures/slow-measurements.js";
import { Measurer } from "./measurer.js";
import type { Measurement } from "./types.js";

type Step = { t: number; out: number[]; raw: number[] };

function run(
  fromMs: number,
  toMs: number,
  stepMs: number,
  channelsAt: (t: number) => number[],
  measurements: readonly Measurement[] = SLOW_MEASUREMENTS,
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
  it("gives one number per measurement", () => {
    expect(last(run(0, MINUTE, SECOND, () => four(0))).out).toHaveLength(SLOW_MEASUREMENTS.length);
  });

  it("gives the numbers in list order", () => {
    const list = SLOW_MEASUREMENTS;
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
    const measurer = new Measurer(SLOW_MEASUREMENTS);
    measurer.measure({ t: 0, channels: four(0) });
    expect(() => measurer.measure({ t: 1000, channels: [0, 0] })).toThrow(/expected 4/);
    expect(() => measurer.measure({ t: 0, channels: four(0) })).toThrow(/must increase/);
    expect(() => measurer.measure({ t: 2000, channels: [0, NaN, 0, 0] })).toThrow(/non-finite/);
  });
});

describe("flat line", () => {
  it("gives zero raw values and the neutral scaled values", () => {
    const step = last(run(0, 2 * HOUR, MINUTE, () => four(3)));
    expect(step.raw).toEqual([0, 0, 0]);
    expect(step.out).toEqual([0.5, 0, 0]);
  });
});

describe("ramp", () => {
  const mvPerHour = 1;
  const ramp = (sign: number) => (t: number) => four((sign * mvPerHour * t) / HOUR);

  it("measures change and spread with their known values", () => {
    const { raw, out } = last(run(0, 6 * HOUR, MINUTE, ramp(1)));
    expect(raw[POSITION.change]).toBeCloseTo(mvPerHour, 2);
    // The spread of a steady ramp is its rate × the memory (5 minutes).
    expect((raw[POSITION.spread] ?? NaN) / (mvPerHour * (5 / 60))).toBeCloseTo(1, 2);
    expect(raw[POSITION.crossings]).toBe(0);
    expect(out[POSITION.change]).toBe(1);
  });

  it("gives a negative change, scaled to 0, when falling", () => {
    const { raw, out } = last(run(0, 6 * HOUR, MINUTE, ramp(-1)));
    expect(raw[POSITION.change]).toBeCloseTo(-mvPerHour, 2);
    expect(out[POSITION.change]).toBe(0);
  });
});

describe("spike train", () => {
  // 1 mV single-reading spikes every 30 s on a 0 mV baseline, read once a second.
  const spikes = (t: number) => four(t % (30 * SECOND) === 15 * SECOND ? 1 : 0);
  const { raw, out } = last(run(0, 20 * MINUTE, SECOND, spikes));

  it("counts exactly 2 crossings per minute", () => {
    expect(raw[POSITION.crossings]).toBeCloseTo(2 / 60, 12);
    expect(out[POSITION.crossings]).toBe(1);
  });

  it("has spread near the standard deviation of the pulse train, and no change", () => {
    const share = 1 / 30;
    expect(raw[POSITION.spread]).toBeGreaterThan(0.75 * Math.sqrt(share * (1 - share)));
    expect(raw[POSITION.spread]).toBeLessThan(1.25 * Math.sqrt(share * (1 - share)));
    expect(Math.abs(raw[POSITION.change] ?? NaN)).toBeLessThan(0.05);
  });
});

describe("simulator input", () => {
  it("keeps every scaled measurement in 0-1 over a simulated day", () => {
    const simulator = new BatterySimulator({ seed: 5 });
    const steps = run(0, 24 * HOUR, MINUTE, (t) => simulator.sampleAt(t));
    const values = steps.flatMap((step) => step.out);
    expect(values.every((value) => Number.isFinite(value) && value >= 0 && value <= 1)).toBe(true);
  });
});

describe("slow health: level and fixed scales", () => {
  const level = (memoryMs: number, between?: [number, number]): Measurement => ({
    type: "level",
    everyMs: SECOND,
    memoryMs,
    ...(between === undefined ? {} : { scale: { between } }),
  });

  it("level: the voltage averaged over its memory, in mV", () => {
    expect(last(run(0, HOUR, SECOND, () => four(550), [level(HOUR)])).out[0]).toBeCloseTo(550, 6);
    // A step from 500 to 600 mV: after one memory the average has come ~63% of the way.
    const steps = run(0, 2 * HOUR, SECOND, (t) => four(t < HOUR ? 500 : 600), [level(HOUR)]);
    expect(last(steps).out[0]).toBeGreaterThan(560);
    expect(last(steps).out[0]).toBeLessThan(566);
  });

  it("a fixed scale places the value between two fixed values, 0 to 1, clamped", () => {
    expect(last(run(0, HOUR, SECOND, () => four(300), [level(HOUR, [0, 1200])])).out[0]).toBeCloseTo(0.25, 6);
    expect(last(run(0, HOUR, SECOND, () => four(1500), [level(HOUR, [0, 1200])])).out[0]).toBe(1);
  });

  it("a fixed scale on change puts steady at 0.5 and a fall at the low end", () => {
    const trend: Measurement = { type: "change", everyMs: SECOND, shortMemoryMs: 5 * MINUTE, longMemoryMs: 20 * MINUTE, scale: { between: [-20, 20] } };
    expect(last(run(0, 6 * HOUR, MINUTE, () => four(550), [trend])).out[0]).toBeCloseTo(0.5, 6);
    expect(last(run(0, 6 * HOUR, MINUTE, (t) => four(550 - (10 * t) / HOUR), [trend])).out[0]).toBeCloseTo(0.25, 2);
  });
});
