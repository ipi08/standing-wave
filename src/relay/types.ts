// The two ends the relay plugs into, so it never depends on a particular
// learning engine or audio engine: a LearningEngine (measurements in, outputs out,
// whenever they come) and an OutputDestination (where outputs go).
// Types only; no runtime code.

export interface LearningEngine {
  /** One line for the terminal, e.g. where it sends and listens. */
  readonly description: string;
  start(): Promise<void>;
  /** Sends the latest measurements. Outputs may come back later, or not at all. */
  send(measurements: readonly number[]): Promise<void>;
  onOutputs(listener: (outputs: number[]) => void): void;
  onError(listener: (error: Error) => void): void;
  close(): Promise<void>;
}

export interface OutputDestination {
  readonly description: string;
  start(): Promise<void>;
  send(outputs: readonly number[]): Promise<void>;
  onError(listener: (error: Error) => void): void;
  close(): Promise<void>;
}

/** Records what went in and what came out; SessionLogger is one. */
export interface RelayLogger {
  log(simulatedTimeMs: number, measurements: readonly number[], outputs: readonly number[]): void;
  close(): void;
}
