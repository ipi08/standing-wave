// Tests for the relay's cycle with stand-in parts and fake timers: engine
// and destination started before anything is sent, measurements sent at
// SEND_RATE_HZ, outputs clamped, logged with the measurements that produced them
// and forwarded, every failure reported, and stop() closing everything.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { N_MEASUREMENTS, SEND_RATE_HZ } from "../test-support/fixed-constants.js";
import { HandDrivenSource } from "../test-support/hand-driven-source.js";
import { clampOutputs, startRelay, type Relay } from "./relay.js";
import type { LearningEngine, OutputDestination, RelayLogger } from "./types.js";

class StandInEngine implements LearningEngine {
  readonly description = "stand-in engine";
  readonly sent: (readonly number[])[] = [];
  started = false;
  closed = false;
  private readonly outputListeners: ((outputs: number[]) => void)[] = [];
  private readonly errorListeners: ((error: Error) => void)[] = [];
  async start(): Promise<void> {
    this.started = true;
  }
  async send(measurements: readonly number[]): Promise<void> {
    this.sent.push(measurements);
  }
  onOutputs(listener: (outputs: number[]) => void): void {
    this.outputListeners.push(listener);
  }
  onError(listener: (error: Error) => void): void {
    this.errorListeners.push(listener);
  }
  async close(): Promise<void> {
    this.closed = true;
  }
  answer(outputs: number[]): void {
    for (const listener of this.outputListeners) listener(outputs);
  }
  fail(error: Error): void {
    for (const listener of this.errorListeners) listener(error);
  }
}

class StandInDestination implements OutputDestination {
  readonly description = "stand-in destination";
  readonly received: (readonly number[])[] = [];
  startedAfterEngine: boolean | undefined;
  closed = false;
  rejectWith: Error | undefined;
  constructor(private readonly engine: StandInEngine) {}
  async start(): Promise<void> {
    this.startedAfterEngine = this.engine.started;
  }
  async send(outputs: readonly number[]): Promise<void> {
    if (this.rejectWith !== undefined) throw this.rejectWith;
    this.received.push(outputs);
  }
  onError(): void {}
  async close(): Promise<void> {
    this.closed = true;
  }
}

class StandInLogger implements RelayLogger {
  readonly lines: { simulatedTimeMs: number; measurements: readonly number[]; outputs: readonly number[] }[] = [];
  closed = false;
  throwOnLog = false;
  log(simulatedTimeMs: number, measurements: readonly number[], outputs: readonly number[]): void {
    if (this.throwOnLog) throw new Error("disk full");
    this.lines.push({ simulatedTimeMs, measurements, outputs });
  }
  close(): void {
    this.closed = true;
  }
}

describe("startRelay", () => {
  let source: HandDrivenSource;
  let engine: StandInEngine;
  let destination: StandInDestination;
  let logger: StandInLogger;
  let errors: Error[];
  let relay: Relay;

  beforeEach(async () => {
    vi.useFakeTimers();
    source = new HandDrivenSource();
    engine = new StandInEngine();
    destination = new StandInDestination(engine);
    logger = new StandInLogger();
    errors = [];
    relay = await startRelay({ source, engine, destination, logger, onError: (error) => errors.push(error) });
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("starts the engine and destination before the source, then sends measurements at SEND_RATE_HZ", () => {
    expect(destination.startedAfterEngine).toBe(true);
    expect(source.running).toBe(true);
    source.push(0);
    vi.advanceTimersByTime(1_000);
    expect(engine.sent).toHaveLength(SEND_RATE_HZ);
    expect(engine.sent[0]).toHaveLength(N_MEASUREMENTS);
  });

  it("clamps the engine's outputs, logs them with the measurements sent, and forwards them", async () => {
    source.push(5_000);
    vi.advanceTimersByTime(1_000 / SEND_RATE_HZ);
    engine.answer([-0.5, 0, 0.5, 1, 1.5, 0.25]);
    await vi.advanceTimersByTimeAsync(0);
    const clamped = [0, 0, 0.5, 1, 1, 0.25];
    expect(destination.received).toEqual([clamped]);
    expect(logger.lines).toEqual([{ simulatedTimeMs: 5_000, measurements: engine.sent[0], outputs: clamped }]);
    expect(relay.latest).toEqual({ simulatedTimeMs: 5_000, measurements: engine.sent[0], outputs: clamped });
  });

  it("reports engine errors, destination failures and logging failures", async () => {
    source.push(0);
    vi.advanceTimersByTime(1_000 / SEND_RATE_HZ);
    engine.fail(new Error("no outputs for 5 s"));
    destination.rejectWith = new Error("socket closed");
    logger.throwOnLog = true;
    engine.answer([0, 0, 0, 0, 0, 0]);
    await vi.advanceTimersByTimeAsync(0);
    expect(errors.map((error) => error.message)).toEqual(["no outputs for 5 s", "disk full", "socket closed"]);
  });

  it("stops the source and closes the engine, destination and logger", async () => {
    await relay.stop();
    expect(source.running).toBe(false);
    expect([engine.closed, destination.closed, logger.closed]).toEqual([true, true, true]);
  });
});

describe("clampOutputs", () => {
  it("keeps every value between 0 and 1", () => {
    expect(clampOutputs([-1, 0.3, 2])).toEqual([0, 0.3, 1]);
  });
});
