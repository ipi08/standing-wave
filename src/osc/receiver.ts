// OscReceiver: listens for one kind of OSC message on one UDP port without
// sharing the port, and reports wrong-shaped messages, a taken port, or
// silence longer than the limit (default 5 s). No engine imports.
import { createSocket, type Socket } from "node:dgram";
import { OSC_HOST } from "../constants.js";
import { checkPort, readFloatMessage, type OscMessageSpec } from "./messages.js";

export const DEFAULT_SILENCE_LIMIT_MS = 5_000;

export type OscReceiverOptions = {
  host?: string;
  /** Report an error after this long without a message. */
  silenceLimitMs?: number;
  /** Added to the silence error, e.g. "Is Wekinator running and in Run mode?" */
  silenceHint?: string;
};

/**
 * Listens for one kind of message on one port. Binds without port sharing,
 * so a second listener on the same port fails at start() instead of
 * silently splitting the messages. Errors go to onError listeners; with none
 * registered they are thrown, which stops the process.
 */
export class OscReceiver {
  private readonly socket: Socket;
  private readonly valueListeners: ((values: number[]) => void)[] = [];
  private readonly errorListeners: ((error: Error) => void)[] = [];
  private readonly host: string;
  private readonly silenceLimitMs: number;
  private readonly silenceHint: string;
  private silenceTimer: ReturnType<typeof setInterval> | undefined;
  private lastMessageAtMs = 0;
  private reportedSilence = false;

  constructor(
    private readonly spec: OscMessageSpec,
    private readonly requestedPort: number,
    options: OscReceiverOptions = {},
  ) {
    checkPort(requestedPort, true);
    this.host = options.host ?? OSC_HOST;
    this.silenceLimitMs = options.silenceLimitMs ?? DEFAULT_SILENCE_LIMIT_MS;
    this.silenceHint = options.silenceHint ?? "";
    this.socket = createSocket({ type: "udp4", reuseAddr: false });
    this.socket.on("message", (packet) => this.receive(packet));
  }

  /** The bound port; differs from the requested one only when 0 was requested. */
  get port(): number {
    return this.socket.address().port;
  }

  onValues(listener: (values: number[]) => void): void {
    this.valueListeners.push(listener);
  }

  onError(listener: (error: Error) => void): void {
    this.errorListeners.push(listener);
  }

  /** Binds the port; rejects if it is already taken. Starts the silence check. */
  async start(): Promise<void> {
    await new Promise<void>((resolve, reject) => {
      const onBindError = (error: NodeJS.ErrnoException): void => {
        this.socket.off("listening", onListening);
        const reason = error.code === "EADDRINUSE" ? "is already in use by another program" : `failed: ${error.message}`;
        reject(new Error(`Cannot listen for ${this.spec.address} on ${this.host}:${this.requestedPort}: port ${reason}`));
      };
      const onListening = (): void => {
        this.socket.off("error", onBindError);
        resolve();
      };
      this.socket.once("error", onBindError);
      this.socket.once("listening", onListening);
      this.socket.bind(this.requestedPort, this.host);
    });
    this.socket.on("error", (error) => this.fail(error));

    this.lastMessageAtMs = Date.now();
    this.silenceTimer = setInterval(() => this.checkSilence(), Math.min(1_000, this.silenceLimitMs));
  }

  async close(): Promise<void> {
    clearInterval(this.silenceTimer);
    this.silenceTimer = undefined;
    await new Promise<void>((resolve) => this.socket.close(() => resolve()));
  }

  private receive(packet: Buffer): void {
    this.lastMessageAtMs = Date.now();
    this.reportedSilence = false;
    let values: number[];
    try {
      values = readFloatMessage(this.spec, packet);
    } catch (error) {
      this.fail(error as Error);
      return;
    }
    for (const listener of this.valueListeners) listener(values);
  }

  private checkSilence(): void {
    const silentForMs = Date.now() - this.lastMessageAtMs;
    if (silentForMs < this.silenceLimitMs || this.reportedSilence) return;
    // Report once per silence; a new message re-arms the check.
    this.reportedSilence = true;
    const hint = this.silenceHint === "" ? "" : ` ${this.silenceHint}`;
    this.fail(new Error(`No ${this.spec.address} received on port ${this.port} for ${silentForMs} ms.${hint}`));
  }

  private fail(error: Error): void {
    if (this.errorListeners.length === 0) throw error;
    for (const listener of this.errorListeners) listener(error);
  }
}
