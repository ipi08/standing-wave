// startMeasurementStream: runs a SignalSource through a measurer (a Measurer,
// or anything that turns a frame into measurements) and hands the latest
// measurements to `send` at a fixed rate, however fast or slow readings arrive.
// describeSignalTime formats signal time for the terminal. No config, engine
// or OSC imports.
import { DAY, HOUR, MINUTE, SECOND, type Frame, type SignalSource } from "../signal/index.js";

export type LatestMeasurements<T = number[]> = { measurements: T; simulatedTimeMs: number };

export type MeasurementStreamOptions<T = number[]> = {
  source: SignalSource;
  /** Receives the latest measurements on every tick; may return a promise. */
  send: (measurements: T, simulatedTimeMs: number) => void | Promise<void>;
  measurer: { measure(frame: Frame): T };
  /** How many times a second the latest measurements are sent. */
  rateHz: number;
  /** Called if `send` throws or rejects; by default the error is rethrown, stopping the process. */
  onError?: (error: Error) => void;
};

export type MeasurementStream<T = number[]> = {
  readonly latest: LatestMeasurements<T> | undefined;
  stop(): void;
};

/**
 * Starts the source and the send timer. Nothing is sent until the first frame
 * arrives; after that the most recent measurements are re-sent on every tick,
 * so the output keeps flowing at a steady rate even when frames are a
 * second or more apart.
 */
export function startMeasurementStream<T = number[]>(options: MeasurementStreamOptions<T>): MeasurementStream<T> {
  const { measurer, rateHz } = options;
  const fail =
    options.onError ??
    ((error: Error) => {
      throw error;
    });
  let latest: LatestMeasurements<T> | undefined;

  options.source.onFrame((frame) => {
    latest = { measurements: measurer.measure(frame), simulatedTimeMs: frame.t };
  });
  options.source.start();

  const timer = setInterval(() => {
    if (latest === undefined) return;
    try {
      const sent = options.send(latest.measurements, latest.simulatedTimeMs);
      if (sent instanceof Promise) sent.catch((error: unknown) => fail(error as Error));
    } catch (error) {
      fail(error as Error);
    }
  }, 1_000 / rateHz);

  return {
    get latest() {
      return latest;
    },
    stop() {
      clearInterval(timer);
      options.source.stop();
    },
  };
}

const twoDigits = (value: number): string => String(Math.floor(value)).padStart(2, "0");

/** e.g. "1d 02:03:04" */
export function describeSignalTime(simulatedTimeMs: number): string {
  const days = Math.floor(simulatedTimeMs / DAY);
  const clock = [
    twoDigits((simulatedTimeMs % DAY) / HOUR),
    twoDigits((simulatedTimeMs % HOUR) / MINUTE),
    twoDigits((simulatedTimeMs % MINUTE) / SECOND),
  ].join(":");
  return `${days > 0 ? `${days}d ` : ""}${clock}`;
}
