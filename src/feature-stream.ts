// startFeatureStream: runs a SignalSource through a FeatureExtractor and hands
// the latest six features to `send` at a fixed rate (default 20 Hz), however
// fast or slow frames arrive; describeFeatures formats them for the terminal.
// Engine-agnostic: no engine or OSC imports.
import { FEATURE_NAMES, FeatureExtractor, type FeatureVector } from "./features/index.js";
import { DAY, HOUR, MINUTE, SECOND, type SignalSource } from "./signal/index.js";

export const DEFAULT_SEND_RATE_HZ = 20;

export type LatestFeatures = { features: FeatureVector; simulatedTimeMs: number };

export type FeatureStreamOptions = {
  source: SignalSource;
  /** Receives the latest features on every tick; may return a promise. */
  send: (features: FeatureVector, simulatedTimeMs: number) => void | Promise<void>;
  extractor?: FeatureExtractor;
  rateHz?: number;
  /** Called if `send` throws or rejects; by default the error is rethrown, stopping the process. */
  onError?: (error: Error) => void;
};

export type FeatureStream = {
  readonly latest: LatestFeatures | undefined;
  stop(): void;
};

/**
 * Starts the source and the send timer. Nothing is sent until the first frame
 * arrives; after that the most recent features are re-sent on every tick, so
 * a receiver that only reacts to input (like Wekinator) keeps responding even
 * when frames are a second or more apart.
 */
export function startFeatureStream(options: FeatureStreamOptions): FeatureStream {
  const extractor = options.extractor ?? new FeatureExtractor();
  const rateHz = options.rateHz ?? DEFAULT_SEND_RATE_HZ;
  const fail =
    options.onError ??
    ((error: Error) => {
      throw error;
    });
  let latest: LatestFeatures | undefined;

  options.source.onFrame((frame) => {
    latest = { features: extractor.extractFeatures(frame), simulatedTimeMs: frame.t };
  });
  options.source.start();

  const timer = setInterval(() => {
    if (latest === undefined) return;
    try {
      const sent = options.send(latest.features, latest.simulatedTimeMs);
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

/** e.g. "moss time 1d 02:03:04  level 0.52  slope 0.48  …" */
export function describeFeatures(simulatedTimeMs: number, features: FeatureVector): string {
  const days = Math.floor(simulatedTimeMs / DAY);
  const clock = [
    twoDigits((simulatedTimeMs % DAY) / HOUR),
    twoDigits((simulatedTimeMs % HOUR) / MINUTE),
    twoDigits((simulatedTimeMs % MINUTE) / SECOND),
  ].join(":");
  const time = `moss time ${days > 0 ? `${days}d ` : ""}${clock}`;
  const values = FEATURE_NAMES.map((name, index) => `${name} ${(features[index] ?? NaN).toFixed(2)}`);
  return [time, ...values].join("  ");
}
