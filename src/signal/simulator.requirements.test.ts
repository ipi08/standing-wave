// Tests for the moss simulator: channel count, determinism, value ranges per
// layer, per-layer propagation delay between channels, and timed emission.
// Uses seeded configs and fake timers only; no wall-clock waits.
import { afterEach, describe, expect, it, vi } from "vitest";
import { LAYER_NAMES, type LayerName } from "./layers.js";
import { MossSimulator, channelDelayMs, type SimulatorOptions } from "./simulator.js";
import { HOUR, MINUTE, type Frame } from "./types.js";

/** Only `name` enabled; no noise or drift, so outputs are exact. */
function only(name: LayerName, extra: SimulatorOptions = {}): MossSimulator {
  const layers = Object.fromEntries(LAYER_NAMES.map((n) => [n, n === name ? {} : false]));
  return new MossSimulator({ noiseMv: 0, drift: false, layers, ...extra });
}

function series(sim: MossSimulator, fromMs: number, toMs: number, stepMs: number): number[][] {
  const out: number[][] = [];
  for (let t = fromMs; t < toMs; t += stepMs) out.push(sim.sampleAt(t));
  return out;
}

function range(values: number[]): [number, number] {
  return [Math.min(...values), Math.max(...values)];
}

describe("channels", () => {
  it("defaults to 4 and accepts 1–16", () => {
    expect(new MossSimulator().sampleAt(0)).toHaveLength(4);
    expect(new MossSimulator({ channels: 1 }).sampleAt(0)).toHaveLength(1);
    expect(new MossSimulator({ channels: 16 }).sampleAt(0)).toHaveLength(16);
  });

  it.each([0, 17, 2.5, NaN])("rejects %s channels", (channels) => {
    expect(() => new MossSimulator({ channels })).toThrow(RangeError);
  });

  it("rejects non-positive speed and spacing", () => {
    expect(() => new MossSimulator({ speed: 0 })).toThrow(RangeError);
    expect(() => new MossSimulator({ spacingMm: -1 })).toThrow(RangeError);
  });
});

describe("determinism", () => {
  it("gives identical output for the same seed and different output for another", () => {
    const ts = [0, 1234, 5 * HOUR, 40 * HOUR];
    const a = new MossSimulator({ seed: 7 });
    const b = new MossSimulator({ seed: 7 });
    const c = new MossSimulator({ seed: 8 });
    for (const t of ts) expect(a.sampleAt(t)).toEqual(b.sampleAt(t));
    expect(ts.map((t) => c.sampleAt(t))).not.toEqual(ts.map((t) => a.sampleAt(t)));
  });
});

describe("value ranges", () => {
  const span: [number, number] = [0, 4 * 24 * HOUR];

  it("stays finite and within the sum of layer amplitudes over 4 days", () => {
    const sim = new MossSimulator({ channels: 8, seed: 3 });
    const values = series(sim, ...span, MINUTE).flat();
    expect(values.every(Number.isFinite)).toBe(true);
    // depolarisation + slow waves + medium + trains + spikes + drift + 6 SD noise
    const bound = { max: 30 + 2 + 0.25 + 0.15 + 0.4 + 1 + 0.12, min: -31 - 2 - 0.25 - 1 - 0.12 };
    const [min, max] = range(values);
    expect(max).toBeLessThanOrEqual(bound.max);
    expect(min).toBeGreaterThanOrEqual(bound.min);
    expect(max).toBeGreaterThan(25);
    expect(min).toBeLessThan(-25);
  });

  it.each([
    ["mediumOscillation", -0.25, 0.25],
    ["slowWaves", -2, 2],
    ["spikeTrains", 0, 0.15],
    ["depolarisation", -31, 30],
  ] as const)("%s stays within [%d, %d] mV", (name, lo, hi) => {
    const values = series(only(name), ...span, MINUTE).flat();
    const [min, max] = range(values);
    expect(min).toBeGreaterThanOrEqual(lo - 1e-9);
    expect(max).toBeLessThanOrEqual(hi + 1e-9);
    expect(max - min).toBeGreaterThan(0.5 * (hi - lo));
  });

  it("fast spikes are non-negative pulses peaking at 0.4 mV", () => {
    const values = series(only("fastSpikes"), 0, 10 * MINUTE, 20).map((c) => c[0] ?? NaN);
    const [min, max] = range(values);
    expect(min).toBeGreaterThanOrEqual(0);
    expect(max).toBeGreaterThan(0.35);
    expect(max).toBeLessThanOrEqual(0.4);
  });

  it("depolarisation occurs once per 18 h interval", () => {
    const ch0 = series(only("depolarisation"), 0, 180 * HOUR, MINUTE).map((c) => c[0] ?? NaN);
    let crossings = 0;
    for (let i = 1; i < ch0.length; i++) {
      if ((ch0[i - 1] ?? 0) < 15 && (ch0[i] ?? 0) >= 15) crossings++;
    }
    expect(crossings).toBe(10);
  });
});

describe("propagation delay", () => {
  it("computes spacing × k / speed", () => {
    expect(channelDelayMs(15, 0.2, 1)).toBe(75_000);
    expect(channelDelayMs(15, 0.02, 2)).toBe(1_500_000);
    expect(channelDelayMs(15, 0.005, 3)).toBe(9_000_000);
  });

  it.each(LAYER_NAMES)("%s reaches channel k exactly k × delay after channel 0", (name) => {
    const sim = only(name);
    const layer = sim.config.layers[name];
    if (layer === false) throw new Error("layer unexpectedly disabled");
    const delay = channelDelayMs(sim.config.spacingMm, layer.speedMmPerS, 1);
    for (const t of [3 * HOUR, 11.5 * HOUR, 29 * HOUR, 50 * HOUR + 777]) {
      const now = sim.sampleAt(t);
      for (let k = 1; k < 4; k++) {
        expect(now[k]).toBeCloseTo(sim.sampleAt(t - k * delay)[0] ?? NaN, 9);
      }
    }
  });

  it("channels differ at the same instant", () => {
    const [a, b] = only("slowWaves").sampleAt(5 * HOUR);
    expect(Math.abs((a ?? 0) - (b ?? 0))).toBeGreaterThan(1e-3);
  });

  it("scales with electrode spacing", () => {
    const near = only("mediumOscillation", { spacingMm: 10 });
    const far = only("mediumOscillation", { spacingMm: 20 });
    const t = 7 * HOUR;
    expect(near.sampleAt(t)[1]).toBeCloseTo(near.sampleAt(t - 500_000)[0] ?? NaN, 9);
    expect(far.sampleAt(t)[1]).toBeCloseTo(far.sampleAt(t - 1_000_000)[0] ?? NaN, 9);
  });
});

describe("timed emission", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("advances simulated time by tickMs × speed per frame and resumes after stop", () => {
    vi.useFakeTimers();
    const sim = new MossSimulator({ speed: 60, tickMs: 50, startMs: 1_000, readingIntervalMs: 3_000 });
    const frames: Frame[] = [];
    sim.onFrame((f) => frames.push(f));

    sim.start();
    vi.advanceTimersByTime(200);
    expect(frames.map((f) => f.t)).toEqual([1_000, 4_000, 7_000, 10_000, 13_000]);
    expect(frames[2]?.channels).toEqual(sim.sampleAt(7_000));

    sim.stop();
    vi.advanceTimersByTime(1_000);
    expect(frames).toHaveLength(5);

    sim.start();
    expect(frames.at(-1)?.t).toBe(16_000);
    sim.stop();
  });

  it.each([1, 60, 600])("keeps readings %s× compressed exactly readingIntervalMs apart in signal time", (speed) => {
    vi.useFakeTimers();
    const sim = new MossSimulator({ speed, tickMs: 50, readingIntervalMs: 50 });
    const times: number[] = [];
    sim.onFrame((f) => times.push(f.t));
    sim.start();
    vi.advanceTimersByTime(500);
    sim.stop();
    // 500 ms of wall time is 500 × speed ms of signal time: one reading per 50 ms, plus the first.
    expect(times).toHaveLength((500 * speed) / 50 + 1);
    expect(times.every((t, index) => t === index * 50)).toBe(true);
  });
});
