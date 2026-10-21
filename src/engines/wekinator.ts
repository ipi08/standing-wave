// WekinatorEngine: Wekinator as a LearningEngine. Sends measurements as
// /wek/inputs to its listening port and listens for /wek/outputs. Wekinator is
// a separate app that trains in its own window and only answers in Run mode;
// this file never reimplements it. No relay or audio imports.
import { OSC_HOST, WEKINATOR_IN_PORT, WEKINATOR_OUT_PORT } from "../constants.js";
import { OscReceiver, OscSender, WEKINATOR_INPUTS, WEKINATOR_OUTPUTS } from "../osc/index.js";
import type { LearningEngine } from "../relay/types.js";

export type WekinatorEngineOptions = {
  host?: string;
  /** Where Wekinator listens for inputs. */
  inputPort?: number;
  /** Where Wekinator sends outputs; 0 picks any free port (for tests). */
  outputPort?: number;
  silenceLimitMs?: number;
};

export class WekinatorEngine implements LearningEngine {
  readonly description: string;
  private readonly sender: OscSender;
  private readonly receiver: OscReceiver;

  constructor(options: WekinatorEngineOptions = {}) {
    const host = options.host ?? OSC_HOST;
    const inputPort = options.inputPort ?? WEKINATOR_IN_PORT;
    const outputPort = options.outputPort ?? WEKINATOR_OUT_PORT;
    this.sender = new OscSender(WEKINATOR_INPUTS, inputPort, host);
    this.receiver = new OscReceiver(WEKINATOR_OUTPUTS, outputPort, {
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

  async start(): Promise<void> {
    await this.receiver.start();
  }

  async send(measurements: readonly number[]): Promise<void> {
    await this.sender.send(measurements);
  }

  onOutputs(listener: (outputs: number[]) => void): void {
    this.receiver.onValues(listener);
  }

  onError(listener: (error: Error) => void): void {
    this.receiver.onError(listener);
  }

  async close(): Promise<void> {
    await Promise.all([this.sender.close(), this.receiver.close()]);
  }
}
