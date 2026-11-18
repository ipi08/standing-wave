// OscSource: a live SignalSource fed by a sensor board over OSC. Each
// `<prefix>/mv` becomes a one-channel Frame (t = ms since start); the board's
// latest `<prefix>/act` and its `<prefix>/spike` events are kept alongside.
// readBoardMessage decodes one packet. Not exported from index.ts (live input).
import { createSocket, type Socket } from "node:dgram";
import { decode } from "node-osc";
import { checkPort } from "../osc/messages.js";
import type { Frame, SignalSource } from "./types.js";

export type BoardMessage = { kind: "mv"; value: number } | { kind: "act"; value: number } | { kind: "spike" };

export type OscSourceOptions = {
  /** Address to listen on; "0.0.0.0" accepts the board from the network. */
  host: string;
  /** 0 lets the OS pick a free port (tests). */
  port: number;
  /** The board's address, e.g. "/sw/001"; messages arrive as <prefix>/mv, /act, /spike. */
  addressPrefix: string;
  /** Report an error after this long without a reading. Default 5 s. */
  silenceLimitMs?: number;
};

/** Decodes one packet from the board; throws, naming the problem, if it is not one of its messages. */
export function readBoardMessage(addressPrefix: string, packet: Buffer): BoardMessage {
  let decoded: { oscType?: string; address?: string; args?: { value: unknown }[] };
  try {
    decoded = decode(packet) as typeof decoded;
  } catch (error) {
    throw new Error(`Malformed OSC packet from the board: ${(error as Error).message}`);
  }
  const address = decoded.oscType === "message" ? decoded.address : undefined;
  const kind = address?.startsWith(`${addressPrefix}/`) ? address.slice(addressPrefix.length + 1) : undefined;
  if (kind !== "mv" && kind !== "act" && kind !== "spike") {
    throw new Error(`Board sent an unexpected address ${address ?? "(a bundle)"}; expected ${addressPrefix}/mv, /act or /spike`);
  }
  if (kind === "spike") return { kind };
  const value = decoded.args?.length === 1 ? decoded.args[0]?.value : undefined;
  if (typeof value !== "number" || !Number.isFinite(value)) {
    throw new Error(`${address} needs one number, got ${JSON.stringify(decoded.args?.map((arg) => arg.value))}`);
  }
  return { kind, value };
}

export class OscSource implements SignalSource {
  /** The board's latest activity (0-1), undefined until the first /act arrives. */
  latestActivity: number | undefined;
  private readonly socket: Socket;
  private readonly frameListeners: ((frame: Frame) => void)[] = [];
  private readonly spikeListeners: (() => void)[] = [];
  private readonly errorListeners: ((error: Error) => void)[] = [];
  private readonly silenceLimitMs: number;
  private bound: Promise<void> | undefined;
  private startedAtMs = 0;
  private lastReadingAtMs = 0;
  private reportedSilence = false;
  private silenceTimer: ReturnType<typeof setInterval> | undefined;

  constructor(private readonly options: OscSourceOptions) {
    checkPort(options.port, true);
    this.silenceLimitMs = options.silenceLimitMs ?? 5_000;
    this.socket = createSocket({ type: "udp4", reuseAddr: false });
    this.socket.on("message", (packet) => this.receive(packet));
  }

  /** The bound port; differs from the requested one only when 0 was requested. */
  get port(): number {
    return this.socket.address().port;
  }

  onFrame(cb: (f: Frame) => void): void {
    this.frameListeners.push(cb);
  }

  onSpike(cb: () => void): void {
    this.spikeListeners.push(cb);
  }

  /** Taken port, unexpected messages, silence. With no listener they are thrown. */
  onError(cb: (error: Error) => void): void {
    this.errorListeners.push(cb);
  }

  start(): void {
    this.listening().catch(() => {}); // already reported through fail()
  }

  /** Starts listening if not already; resolves once the port is bound. */
  listening(): Promise<void> {
    this.bound ??= new Promise<void>((resolve, reject) => {
      const onBindError = (error: NodeJS.ErrnoException): void => {
        const reason = error.code === "EADDRINUSE" ? "is already in use by another program" : `failed: ${error.message}`;
        const failure = new Error(`Cannot listen for the board on ${this.options.host}:${this.options.port}: port ${reason}`);
        reject(failure);
        this.fail(failure);
      };
      this.socket.once("error", onBindError);
      this.socket.bind(this.options.port, this.options.host, () => {
        this.socket.off("error", onBindError);
        this.socket.on("error", (error) => this.fail(error));
        this.startedAtMs = this.lastReadingAtMs = Date.now();
        this.silenceTimer = setInterval(() => this.checkSilence(), Math.min(1_000, this.silenceLimitMs));
        resolve();
      });
    });
    return this.bound;
  }

  stop(): void {
    clearInterval(this.silenceTimer);
    this.silenceTimer = undefined;
    try {
      this.socket.close();
    } catch {
      // already closed
    }
  }

  private receive(packet: Buffer): void {
    let message: BoardMessage;
    try {
      message = readBoardMessage(this.options.addressPrefix, packet);
    } catch (error) {
      this.fail(error as Error);
      return;
    }
    if (message.kind === "act") this.latestActivity = message.value;
    if (message.kind === "spike") for (const cb of this.spikeListeners) cb();
    if (message.kind !== "mv") return;
    const now = Date.now();
    this.lastReadingAtMs = now;
    this.reportedSilence = false;
    const frame: Frame = { t: now - this.startedAtMs, channels: [message.value] };
    for (const cb of this.frameListeners) cb(frame);
  }

  private checkSilence(): void {
    const silentForMs = Date.now() - this.lastReadingAtMs;
    if (silentForMs < this.silenceLimitMs || this.reportedSilence) return;
    // Report once per silence; the next reading re-arms the check.
    this.reportedSilence = true;
    this.fail(
      new Error(
        `No ${this.options.addressPrefix}/mv received on port ${this.port} for ${silentForMs} ms. ` +
          "Is the board on, and on the same network?",
      ),
    );
  }

  private fail(error: Error): void {
    if (this.errorListeners.length === 0) throw error;
    for (const cb of this.errorListeners) cb(error);
  }
}
