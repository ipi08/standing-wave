// Tests for startMeasurementStream with a hand-driven source and fake timers:
// nothing sent before the first frame, the latest measurements re-sent
// 20 times a second however slowly frames arrive, send failures
// reported, and stop() halting both the timer and the source. Also signal
// time as shown in the terminal.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DAY, HOUR, MINUTE, SECOND } from "../signal/index.js";
import { HandDrivenSource } from "../test-fixtures/hand-driven-source.js";
import { describeSignalTime, startMeasurementStream } from "./measurement-stream.js";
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

describe("signal time for the terminal", () => {
  it("shows hours, minutes and seconds", () => {
    expect(describeSignalTime(2 * HOUR + 3 * MINUTE + 4 * SECOND)).toBe("02:03:04");
  });

  it("adds days once signal time passes 24 hours", () => {
    expect(describeSignalTime(DAY + HOUR)).toBe("1d 01:00:00");
  });
});
