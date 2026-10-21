// WekinatorEngine: sends measurements to Wekinator as /wek/inputs and passes
// its /wek/outputs on, clamped to 0-1 (Wekinator can overshoot). Wekinator is
// a separate app that trains in its own window and only answers in Run mode;
// this file never reimplements it. Is handed its host, ports and counts; no
// config or audio imports.
import { OscReceiver, OscSender, wekinatorInputs, wekinatorOutputs } from "../osc/index.js";

export type WekinatorEngineOptions = {
  host: string;
  /** Where Wekinator listens for inputs. */
  inputPort: number;
  /** Where Wekinator sends outputs; 0 picks any free port (for tests). */
  outputPort: number;
  /** How many measurements each /wek/inputs carries. */
  inputCount: number;
  /** How many outputs each /wek/outputs carries. */
  outputCount: number;
  silenceLimitMs?: number;
};

/** Keeps every output between 0 and 1. */
export const clampOutputs = (outputs: readonly number[]): number[] =>
  outputs.map((value) => Math.min(1, Math.max(0, value)));

export class WekinatorEngine {
  readonly description: string;
  private readonly sender: OscSender;
  private readonly receiver: OscReceiver;

  constructor(options: WekinatorEngineOptions) {
    const { host, inputPort, outputPort } = options;
    this.sender = new OscSender(wekinatorInputs(options.inputCount), inputPort, host);
    this.receiver = new OscReceiver(wekinatorOutputs(options.outputCount), outputPort, {
      host,
      ...(options.silenceLimitMs === undefined ? {} : { silenceLimitMs: options.silenceLimitMs }),
      silenceHint: "Is Wekinator running, with a trained project in Run mode? (No outputs while recording is normal.)",
    });
    this.description = `Wekinator: /wek/inputs to ${host}:${inputPort}, /wek/outputs on port ${outputPort}`;
  }

  /** The port outputs are received on; differs from the requested one only when 0 was requested. */
  get outputPort(): number {
    return this.receiver.port;
  }

  /** Starts listening for outputs; rejects if the port is taken. */
  async start(): Promise<void> {
    await this.receiver.start();
  }

  async send(measurements: readonly number[]): Promise<void> {
    await this.sender.send(measurements);
  }

  /** Receives each answer, clamped to 0-1. */
  onOutputs(listener: (outputs: number[]) => void): void {
    this.receiver.onValues((outputs) => listener(clampOutputs(outputs)));
  }

  onError(listener: (error: Error) => void): void {
    this.receiver.onError(listener);
  }

  async close(): Promise<void> {
    await Promise.all([this.sender.close(), this.receiver.close()]);
  }
}
