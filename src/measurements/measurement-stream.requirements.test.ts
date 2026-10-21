// Tests for startMeasurementStream with a hand-driven source and fake timers:
// nothing sent before the first frame, the latest measurements re-sent
// 20 times a second however slowly frames arrive, send failures
// reported, and stop() halting both the timer and the source. Also the
// terminal formats.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DAY, HOUR, MINUTE, SECOND } from "../signal/index.js";
import { HandDrivenSource } from "../test-fixtures/hand-driven-source.js";
import { describeMeasurements, listMeasurements, startMeasurementStream } from "./measurement-stream.js";
import { Measurer } from "./measurer.js";
import type { Measurement } from "./types.js";

const SEND_RATE_HZ = 20;
const TWO_MEASUREMENTS: Measurement[] = [
  { type: "spread", everyMs: SECOND, memoryMs: MINUTE },
  { type: "change", everyMs: SECOND, shortMemoryMs: MINUTE, longMemoryMs: 2 * MINUTE },
];

describe("startMeasurementStream", () => {
  let source: HandDrivenSource;
  let sent: { measurements: number[]; simulatedTimeMs: number }[];

  beforeEach(() => {
    vi.useFakeTimers();
    source = new HandDrivenSource();
    sent = [];
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  const start = () =>
    startMeasurementStream({
      source,
      measurer: new Measurer(TWO_MEASUREMENTS),
      rateHz: SEND_RATE_HZ,
      send: (measurements, simulatedTimeMs) => {
        sent.push({ measurements, simulatedTimeMs });
      },
    });

  it("starts the source and sends nothing before the first frame", () => {
    start();
    expect(source.running).toBe(true);
    vi.advanceTimersByTime(1_000);
    expect(sent).toEqual([]);
  });

  it("re-sends the latest measurements at the send rate when frames arrive once a second", () => {
    start();
    source.push(0);
    vi.advanceTimersByTime(1_000);
    source.push(1_000);
    vi.advanceTimersByTime(1_000);
    expect(sent).toHaveLength(2 * SEND_RATE_HZ);
    expect(sent.slice(0, SEND_RATE_HZ).every((entry) => entry.simulatedTimeMs === 0)).toBe(true);
    expect(sent.slice(SEND_RATE_HZ).every((entry) => entry.simulatedTimeMs === 1_000)).toBe(true);
    expect(sent[0]?.measurements).toHaveLength(TWO_MEASUREMENTS.length);
  });

  it("stops the timer and the source", () => {
    const stream = start();
    source.push(0);
    stream.stop();
    vi.advanceTimersByTime(1_000);
    expect(sent).toEqual([]);
    expect(source.running).toBe(false);
  });

  it("reports a rejected send instead of losing it", async () => {
    const errors: Error[] = [];
    startMeasurementStream({
      source,
      measurer: new Measurer(TWO_MEASUREMENTS),
      rateHz: SEND_RATE_HZ,
      send: () => Promise.reject(new Error("socket closed")),
      onError: (error) => errors.push(error),
    });
    source.push(0);
    await vi.advanceTimersByTimeAsync(1_000 / SEND_RATE_HZ);
    expect(errors.map((error) => error.message)).toEqual(["socket closed"]);
  });
});

describe("terminal formats", () => {
  it("shows signal time, then each measurement to two decimals, in order", () => {
    expect(describeMeasurements(2 * HOUR + 3 * MINUTE + 4 * SECOND, [0.5, 0.25, 1, 0.123])).toBe(
      "signal time 02:03:04  measurements 0.50 0.25 1.00 0.12",
    );
  });

  it("adds days once signal time passes 24 hours", () => {
    expect(describeMeasurements(DAY + HOUR, [0])).toMatch(/^signal time 1d 01:00:00 /);
  });

  it("lists each measurement by position, type and rate", () => {
    expect(
      listMeasurements([
        { type: "spread", everyMs: SECOND, memoryMs: MINUTE, scale: { overMs: HOUR, minimumRange: 1 } },
        { type: "crossings", everyMs: 0, thresholdMemoryMs: SECOND, windowMs: SECOND },
      ]),
    ).toBe("  1. spread, every 1 s, scaled 0-1\n  2. crossings, every reading");
  });
});
