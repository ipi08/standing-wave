// Tests for startFeatureStream with a hand-driven source and fake timers:
// nothing sent before the first frame, the latest features re-sent 20 times a
// second however slowly frames arrive, send failures reported, and stop()
// halting both the timer and the source. Also the terminal status format.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { describeFeatures, startFeatureStream } from "./feature-stream.js";
import type { FeatureVector } from "./features/index.js";
import { DAY, HOUR, MINUTE, SECOND, type Frame, type SignalSource } from "./signal/index.js";

/** A SignalSource whose frames are pushed by the test. */
class HandDrivenSource implements SignalSource {
  running = false;
  private readonly listeners: ((frame: Frame) => void)[] = [];
  start(): void {
    this.running = true;
  }
  stop(): void {
    this.running = false;
  }
  onFrame(listener: (frame: Frame) => void): void {
    this.listeners.push(listener);
  }
  push(t: number): void {
    for (const listener of this.listeners) listener({ t, channels: [0, 0, 0, 0] });
  }
}

describe("startFeatureStream", () => {
  let source: HandDrivenSource;
  let sent: { features: FeatureVector; simulatedTimeMs: number }[];

  beforeEach(() => {
    vi.useFakeTimers();
    source = new HandDrivenSource();
    sent = [];
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  const start = (onError?: (error: Error) => void) =>
    startFeatureStream({
      source,
      send: (features, simulatedTimeMs) => {
        sent.push({ features, simulatedTimeMs });
      },
      ...(onError === undefined ? {} : { onError }),
    });

  it("starts the source and sends nothing before the first frame", () => {
    start();
    expect(source.running).toBe(true);
    vi.advanceTimersByTime(1_000);
    expect(sent).toEqual([]);
  });

  it("re-sends the latest features 20 times a second when frames arrive once a second", () => {
    start();
    source.push(0);
    vi.advanceTimersByTime(1_000);
    source.push(1_000);
    vi.advanceTimersByTime(1_000);
    expect(sent).toHaveLength(40);
    expect(sent.slice(0, 20).every((entry) => entry.simulatedTimeMs === 0)).toBe(true);
    expect(sent.slice(20).every((entry) => entry.simulatedTimeMs === 1_000)).toBe(true);
    expect(sent[0]?.features).toHaveLength(6);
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
    startFeatureStream({
      source,
      send: () => Promise.reject(new Error("socket closed")),
      onError: (error) => errors.push(error),
    });
    source.push(0);
    await vi.advanceTimersByTimeAsync(50);
    expect(errors.map((error) => error.message)).toEqual(["socket closed"]);
  });
});

describe("describeFeatures", () => {
  const features: FeatureVector = [0.5, 0.25, 1, 0, 0.123, 0.987];

  it("shows moss time and each feature to two decimals", () => {
    expect(describeFeatures(2 * HOUR + 3 * MINUTE + 4 * SECOND, features)).toBe(
      "moss time 02:03:04  level 0.50  slope 0.25  activity 1.00  spikeRate 0.00  travel 0.12  eventPhase 0.99",
    );
  });

  it("adds days once moss time passes 24 hours", () => {
    expect(describeFeatures(DAY + HOUR, features)).toMatch(/^moss time 1d 01:00:00 /);
  });
});
