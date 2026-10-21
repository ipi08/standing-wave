// startMeasurementStream: runs a SignalSource through a Measurer and hands the
// latest measurements to `send` at a fixed rate (SEND_RATE_HZ), however fast
// or slow readings arrive. describeMeasurements and listMeasurements format
// them for the terminal. Engine-agnostic: no engine or OSC imports.
import { MEASUREMENTS, SEND_RATE_HZ } from "../constants.js";
import { Measurer, type Measurement } from "../measurements/index.js";
import { DAY, HOUR, MINUTE, SECOND, type SignalSource } from "../signal/index.js";

export type LatestMeasurements = { measurements: number[]; simulatedTimeMs: number };

export type MeasurementStreamOptions = {
  source: SignalSource;
  /** Receives the latest measurements on every tick; may return a promise. */
  send: (measurements: number[], simulatedTimeMs: number) => void | Promise<void>;
  measurer?: Measurer;
  rateHz?: number;
  /** Called if `send` throws or rejects; by default the error is rethrown, stopping the process. */
  onError?: (error: Error) => void;
};

export type MeasurementStream = {
  readonly latest: LatestMeasurements | undefined;
  stop(): void;
};

/**
 * Starts the source and the send timer. Nothing is sent until the first frame
 * arrives; after that the most recent measurements are re-sent on every tick,
 * so a receiver that only reacts to input (like Wekinator) keeps responding
 * even when frames are a second or more apart.
 */
export function startMeasurementStream(options: MeasurementStreamOptions): MeasurementStream {
  const measurer = options.measurer ?? new Measurer();
  const rateHz = options.rateHz ?? SEND_RATE_HZ;
  const fail =
    options.onError ??
    ((error: Error) => {
      throw error;
    });
  let latest: LatestMeasurements | undefined;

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

/** e.g. "signal time 1d 02:03:04  measurements 0.52 0.48 …" */
export function describeMeasurements(simulatedTimeMs: number, measurements: readonly number[]): string {
  return `signal time ${describeSignalTime(simulatedTimeMs)}  measurements ${measurements.map((value) => value.toFixed(2)).join(" ")}`;
}

/** One line per measurement for start-up, e.g. "  1. crossings, every reading, scaled 0-1". */
export function listMeasurements(measurements: readonly Measurement[] = MEASUREMENTS): string {
  return measurements
    .map(({ type, everyMs, scale }, index) => {
      const rate = everyMs === 0 ? "every reading" : `every ${everyMs / SECOND} s`;
      return `  ${index + 1}. ${type}, ${rate}${scale === undefined ? "" : ", scaled 0-1"}`;
    })
    .join("\n");
}
