// startRelay: the engine's one cycle. Listen to a source -> measure the readings
// -> send the measurements to a learning engine at SEND_RATE_HZ; listen to
// the engine's outputs -> transform them (default: clamp to 0-1) -> log ->
// send to a destination. Knows nothing about which engine or destination.
import { SEND_RATE_HZ } from "../constants.js";
import { startMeasurementStream, type MeasurementStream } from "./measurement-stream.js";
import type { Measurer } from "../measurements/index.js";
import type { SignalSource } from "../signal/index.js";
import type { LearningEngine, OutputDestination, RelayLogger } from "./types.js";

/** Keeps every output between 0 and 1; learning engines can overshoot. */
export const clampOutputs = (outputs: readonly number[]): number[] =>
  outputs.map((value) => Math.min(1, Math.max(0, value)));

export type RelayOptions = {
  source: SignalSource;
  engine: LearningEngine;
  destination: OutputDestination;
  logger?: RelayLogger;
  measurer?: Measurer;
  transformOutputs?: (outputs: readonly number[]) => number[];
  rateHz?: number;
  /** Every failure ends up here: the source, the engine, the destination or logging. */
  onError: (error: Error) => void;
};

export type RelaySnapshot = {
  simulatedTimeMs: number;
  measurements: readonly number[];
  /** The most recent transformed outputs, once the engine has answered. */
  outputs: readonly number[] | undefined;
};

export type Relay = {
  readonly latest: RelaySnapshot | undefined;
  stop(): Promise<void>;
};

/** Starts the engine and destination first, then the source, so nothing is sent before both are ready. */
export async function startRelay(options: RelayOptions): Promise<Relay> {
  const { engine, destination, logger, onError } = options;
  const transform = options.transformOutputs ?? clampOutputs;
  let stream: MeasurementStream | undefined;
  let latestOutputs: number[] | undefined;

  engine.onError(onError);
  destination.onError(onError);
  engine.onOutputs((engineOutputs) => {
    const outputs = transform(engineOutputs);
    latestOutputs = outputs;
    // The engine answers the measurements most recently sent, so they are logged together.
    const sent = stream?.latest;
    try {
      if (sent !== undefined) logger?.log(sent.simulatedTimeMs, sent.measurements, outputs);
    } catch (error) {
      onError(error as Error);
    }
    destination.send(outputs).catch((error: unknown) => onError(error as Error));
  });

  await engine.start();
  await destination.start();
  stream = startMeasurementStream({
    source: options.source,
    rateHz: options.rateHz ?? SEND_RATE_HZ,
    send: (measurements) => engine.send(measurements),
    onError,
    ...(options.measurer === undefined ? {} : { measurer: options.measurer }),
  });

  return {
    get latest() {
      const sent = stream?.latest;
      if (sent === undefined) return undefined;
      return { simulatedTimeMs: sent.simulatedTimeMs, measurements: sent.measurements, outputs: latestOutputs };
    },
    async stop() {
      stream?.stop();
      await Promise.all([engine.close(), destination.close()]);
      logger?.close();
    },
  };
}
