// Requirement tests for the battery simulator: it behaves like the recorded
// batteries (a steady level, a smooth wander of a few mV over seconds, each
// battery on its own, random board spikes a few times a minute, board
// activity), stays the same for a seed, and emits readings in signal time.
// Seeded and fake timers only; no wall-clock waits.
import { afterEach, describe, expect, it, vi } from "vitest";
import { BatterySimulator } from "./simulator.js";
import { HOUR, MINUTE, SECOND, type Frame } from "./types.js";

const average = (values: readonly number[]): number => values.reduce((sum, value) => sum + value, 0) / values.length;
const standardDeviation = (values: readonly number[]): number => {
  const mean = average(values);
  return Math.sqrt(average(values.map((value) => (value - mean) ** 2)));
};
const correlation = (a: readonly number[], b: readonly number[]): number => {
  const [meanA, meanB] = [average(a), average(b)];
  const together = average(a.map((value, i) => (value - meanA) * ((b[i] ?? 0) - meanB)));
  return together / (standardDeviation(a) * standardDeviation(b));
};
/** One battery's readings every `stepMs` over `durationMs`. */
const readings = (simulator: BatterySimulator, channel: number, durationMs: number, stepMs: number): number[] =>
  Array.from({ length: Math.floor(durationMs / stepMs) }, (_, i) => simulator.sampleAt(i * stepMs)[channel] ?? NaN);

describe("channels", () => {
  it("defaults to 4 and accepts 1–16", () => {
    expect(new BatterySimulator().sampleAt(0)).toHaveLength(4);
    expect(new BatterySimulator({ channels: 1 }).sampleAt(0)).toHaveLength(1);
    expect(new BatterySimulator({ channels: 16 }).sampleAt(0)).toHaveLength(16);
  });

  it.each([0, 17, 2.5, NaN])("refuses %s channels", (channels) => {
    expect(() => new BatterySimulator({ channels })).toThrow(RangeError);
  });

  it("refuses a speed or reading interval that is not positive", () => {
    expect(() => new BatterySimulator({ speed: 0 })).toThrow(RangeError);
    expect(() => new BatterySimulator({ readingIntervalMs: -1 })).toThrow(RangeError);
  });
});

describe("like the recorded batteries", () => {
  const simulator = new BatterySimulator({ seed: 3 });
  const hour = [0, 1, 2, 3].map((channel) => readings(simulator, channel, HOUR, 200));

  it("sits near 550 mV, the b channels (2nd, 4th, ...) about 10 mV higher", () => {
    expect(average(hour[0] ?? [])).toBeGreaterThan(548);
    expect(average(hour[0] ?? [])).toBeLessThan(552);
    expect(average(hour[1] ?? []) - average(hour[0] ?? [])).toBeGreaterThan(7);
    expect(average(hour[1] ?? []) - average(hour[0] ?? [])).toBeLessThan(13);
  });

  it("wanders about 2 mV, with no slow movement: five-minute averages stay within 1 mV of the hour's", () => {
    for (const battery of hour) {
      expect(standardDeviation(battery)).toBeGreaterThan(1.5);
      expect(standardDeviation(battery)).toBeLessThan(3);
      const fiveMinutes = Array.from({ length: 12 }, (_, i) => average(battery.slice(i * 1_500, (i + 1) * 1_500)));
      expect(fiveMinutes.every((mean) => Math.abs(mean - average(battery)) < 1)).toBe(true);
    }
  });

  it("wanders smoothly: readings a second apart move together, a minute apart hardly", () => {
    const battery = hour[0] ?? [];
    expect(correlation(battery.slice(0, -5), battery.slice(5))).toBeGreaterThan(0.8); // 1 s
    expect(Math.abs(correlation(battery.slice(0, -300), battery.slice(300)))).toBeLessThan(0.5); // 60 s
  });

  it("wanders each battery on its own", () => {
    expect(Math.abs(correlation(hour[0] ?? [], hour[2] ?? []))).toBeLessThan(0.3);
  });

  it("gives each battery random board spikes, about 4.5 a minute, with a jump in its voltage", () => {
    const counts = [0, 1, 2, 3].map((channel) => simulator.boardSpikesBetween(channel, 0, HOUR));
    for (const count of counts) {
      expect(count / 60).toBeGreaterThan(3.5);
      expect(count / 60).toBeLessThan(5.5);
    }
    const at = simulator.boardSpikeTimes(0, 0, 10 * MINUTE)[0] ?? NaN;
    expect((simulator.sampleAt(at)[0] ?? 0) - (simulator.sampleAt(at - 2 * SECOND)[0] ?? 0)).toBeGreaterThan(2);
  });

  it("gives board activity between 0 and 1, around 0.2", () => {
    const activity = Array.from({ length: 600 }, (_, i) => simulator.activityAt(i * SECOND)).flat();
    expect(activity.every((value) => value >= 0 && value <= 1)).toBe(true);
    expect(average(activity)).toBeGreaterThan(0.1);
    expect(average(activity)).toBeLessThan(0.3);
  });
});

describe("slow health, for mock situations", () => {
  it("starts from a chosen level and drifts each battery at its own rate in mV an hour, the rates repeating across batteries", () => {
    const simulator = new BatterySimulator({ seed: 3, levelMv: 300, mvPerHour: [-30, 20] });
    const at = (t: number, channel: number): number => average(readings(simulator, channel, 5 * MINUTE, 200).map((_, i) => simulator.sampleAt(t + i * 200)[channel] ?? NaN));
    expect(at(0, 0)).toBeCloseTo(300, -1);
    expect(at(2 * HOUR, 0) - at(0, 0)).toBeCloseTo(-60, -1); // falling 30 an hour
    expect(at(2 * HOUR, 1) - at(0, 1)).toBeCloseTo(40, -1); // rising 20 an hour
    expect(at(2 * HOUR, 2) - at(0, 2)).toBeCloseTo(-60, -1); // the third battery takes the first rate again
  });

  it("stays at its steady level without them", () => {
    const simulator = new BatterySimulator({ seed: 3 });
    expect(Math.abs((simulator.sampleAt(5 * HOUR)[0] ?? 0) - 550)).toBeLessThan(10);
  });
});

describe("determinism", () => {
  it("gives identical output for the same seed and different output for another", () => {
    const times = [0, 1234, 5 * HOUR, 40 * HOUR];
    const [a, b, c] = [new BatterySimulator({ seed: 7 }), new BatterySimulator({ seed: 7 }), new BatterySimulator({ seed: 8 })];
    for (const t of times) expect(a.sampleAt(t)).toEqual(b.sampleAt(t));
    expect(times.map((t) => c.sampleAt(t))).not.toEqual(times.map((t) => a.sampleAt(t)));
  });
});

describe("timed emission", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("advances simulated time by tickMs × speed per frame and resumes after stop", () => {
    vi.useFakeTimers();
    const simulator = new BatterySimulator({ speed: 60, tickMs: 50, startMs: 1_000, readingIntervalMs: 3_000 });
    const frames: Frame[] = [];
    simulator.onFrame((frame) => frames.push(frame));

    simulator.start();
    vi.advanceTimersByTime(200);
    expect(frames.map((frame) => frame.t)).toEqual([1_000, 4_000, 7_000, 10_000, 13_000]);
    expect(frames[2]?.channels).toEqual(simulator.sampleAt(7_000));

    simulator.stop();
    vi.advanceTimersByTime(1_000);
    expect(frames).toHaveLength(5);

    simulator.start();
    expect(frames.at(-1)?.t).toBe(16_000);
    simulator.stop();
  });

  it("puts the board's activity and the spikes since the last reading in each frame", () => {
    vi.useFakeTimers();
    const simulator = new BatterySimulator({ speed: 600, readingIntervalMs: 50 });
    const frames: Frame[] = [];
    simulator.onFrame((frame) => frames.push(frame));
    simulator.start();
    vi.advanceTimersByTime(1_000); // 10 minutes of signal time
    simulator.stop();
    const last = frames.at(-1)?.t ?? 0;
    expect(frames[1]?.activity).toEqual(simulator.activityAt(frames[1]?.t ?? NaN));
    expect(frames.reduce((total, frame) => total + (frame.spikes?.[0] ?? 0), 0)).toBe(simulator.boardSpikesBetween(0, -50, last));
  });

  it.each([1, 60, 600])("keeps readings %s× compressed exactly readingIntervalMs apart in signal time", (speed) => {
    vi.useFakeTimers();
    const simulator = new BatterySimulator({ speed, tickMs: 50, readingIntervalMs: 50 });
    const times: number[] = [];
    simulator.onFrame((frame) => times.push(frame.t));
    simulator.start();
    vi.advanceTimersByTime(500);
    simulator.stop();
    // 500 ms of wall time is 500 × speed ms of signal time: one reading per 50 ms, plus the first.
    expect(times).toHaveLength((500 * speed) / 50 + 1);
    expect(times.every((t, index) => t === index * 50)).toBe(true);
  });
});
