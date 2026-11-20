// OscSource: a live SignalSource fed over OSC by sensor boards, one channel per
// configured address (e.g. "/sw/002a" receives /sw/002a/mv, /act, /spike).
// Every readingIntervalMs it emits a Frame holding each channel's latest mV
// (a broken channel, never heard or silent past the limit, is marked in
// Frame.broken and filled with the working channels' average);
// each channel's latest activity and its spikes are kept alongside. Message
// kinds listed in `ignore` (e.g. a board's screen commands) are dropped.
// readBoardMessage decodes one packet. Not exported from index.ts (live input).
import { createSocket, type Socket } from "node:dgram";
import { decode } from "node-osc";
import { checkPort } from "../osc/messages.js";
import type { Frame, SignalSource } from "./types.js";

export type BoardMessage =
  | ({ channel: number } & ({ kind: "mv"; value: number } | { kind: "act"; value: number } | { kind: "spike" }))
  | { kind: "ignored" };

export type OscSourceOptions = {
  /** Address to listen on; "0.0.0.0" accepts the boards from the network. */
  host: string;
  /** 0 lets the OS pick a free port (tests). */
  port: number;
  /** One address per channel, in channel order; messages arrive as <address>/mv, /act, /spike. */
  channels: readonly string[];
  /** Kinds of message to drop silently, for any address: e.g. "scene" drops /sw/002/scene. */
  ignore?: readonly string[] | undefined;
  /** How often a Frame is emitted (ms). */
  readingIntervalMs: number;
  /** Report a channel after this long without a reading. Default 5 s. */
  silenceLimitMs?: number | undefined;
};

/** Decodes one packet; throws, naming the problem, if it is neither for one of the channels nor an ignored kind. */
export function readBoardMessage(channels: readonly string[], packet: Buffer, ignore: readonly string[] = []): BoardMessage {
  let decoded: { oscType?: string; address?: string; args?: { value: unknown }[] };
  try {
    decoded = decode(packet) as typeof decoded;
  } catch (error) {
    throw new Error(`Malformed OSC packet from a board: ${(error as Error).message}`);
  }
  const address = decoded.oscType === "message" ? decoded.address : undefined;
  const slash = address?.lastIndexOf("/") ?? -1;
  const channel = address === undefined ? -1 : channels.indexOf(address.slice(0, slash));
  const kind = address?.slice(slash + 1);
  if (kind !== undefined && ignore.includes(kind)) return { kind: "ignored" };
  if (channel === -1 || (kind !== "mv" && kind !== "act" && kind !== "spike")) {
    throw new Error(
      `Board sent an unexpected address ${address ?? "(a bundle)"}; ` +
        `expected <channel>/mv, /act or /spike for a channel in ${channels.join(", ")}`,
    );
  }
  if (kind === "spike") return { channel, kind };
  const value = decoded.args?.length === 1 ? decoded.args[0]?.value : undefined;
  if (typeof value !== "number" || !Number.isFinite(value)) {
    throw new Error(`${address} needs one number, got ${JSON.stringify(decoded.args?.map((arg) => arg.value))}`);
  }
  return { channel, kind, value };
}

export class OscSource implements SignalSource {
  /** Each channel's latest activity (0-1), undefined until its first /act arrives. */
  readonly latestActivity: (number | undefined)[];
  private readonly latestMv: (number | undefined)[];
  private readonly lastReadingAtMs: number[];
  private readonly reportedSilence: boolean[];
  private readonly reportedAddresses = new Set<string>();
  private readonly spikesSinceLastFrame: number[];
  private readonly socket: Socket;
  private readonly frameListeners: ((frame: Frame) => void)[] = [];
  private readonly spikeListeners: ((channel: number) => void)[] = [];
  private readonly errorListeners: ((error: Error) => void)[] = [];
  private readonly silenceLimitMs: number;
  private bound: Promise<void> | undefined;
  private startedAtMs = 0;
  private timers: ReturnType<typeof setInterval>[] = [];

  constructor(private readonly options: OscSourceOptions) {
    checkPort(options.port, true);
    if (options.channels.length === 0) throw new RangeError("OscSource needs at least one channel");
    if (!(options.readingIntervalMs > 0)) throw new RangeError(`readingIntervalMs must be positive, got ${options.readingIntervalMs}`);
    const perChannel = <T>(value: T): T[] => options.channels.map(() => value);
    this.latestActivity = perChannel(undefined);
    this.latestMv = perChannel(undefined);
    this.lastReadingAtMs = perChannel(0);
    this.reportedSilence = perChannel(false);
    this.spikesSinceLastFrame = perChannel(0);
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

  /** Called with the channel's index (0 = the first configured address). */
  onSpike(cb: (channel: number) => void): void {
    this.spikeListeners.push(cb);
  }

  /** Taken port, unexpected addresses (once each), a quiet channel. With no listener they are thrown. */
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
        const failure = new Error(`Cannot listen for the boards on ${this.options.host}:${this.options.port}: port ${reason}`);
        reject(failure);
        this.fail(failure);
      };
      this.socket.once("error", onBindError);
      this.socket.bind(this.options.port, this.options.host, () => {
        this.socket.off("error", onBindError);
        this.socket.on("error", (error) => this.fail(error));
        this.startedAtMs = Date.now();
        this.lastReadingAtMs.fill(this.startedAtMs);
        this.timers = [
          setInterval(() => this.emitFrame(), this.options.readingIntervalMs),
          setInterval(() => this.checkSilence(), Math.min(1_000, this.silenceLimitMs)),
        ];
        resolve();
      });
    });
    return this.bound;
  }

  stop(): void {
    for (const timer of this.timers) clearInterval(timer);
    this.timers = [];
    try {
      this.socket.close();
    } catch {
      // already closed
    }
  }

  private receive(packet: Buffer): void {
    let message: BoardMessage;
    try {
      message = readBoardMessage(this.options.channels, packet, this.options.ignore);
    } catch (error) {
      // Report each unexpected address once; a board sends several a second.
      const key = (error as Error).message;
      if (!this.reportedAddresses.has(key)) {
        this.reportedAddresses.add(key);
        this.fail(error as Error);
      }
      return;
    }
    if (message.kind === "ignored") return;
    const { channel } = message;
    if (message.kind === "act") this.latestActivity[channel] = message.value;
    if (message.kind === "spike") {
      this.spikesSinceLastFrame[channel] = (this.spikesSinceLastFrame[channel] ?? 0) + 1;
      for (const cb of this.spikeListeners) cb(channel);
    }
    if (message.kind !== "mv") return;
    this.latestMv[channel] = message.value;
    this.lastReadingAtMs[channel] = Date.now();
    this.reportedSilence[channel] = false;
  }

  /** Broken channels (by index): never heard from, or silent past the limit. Their value in each Frame is filled in. */
  get standIns(): number[] {
    const now = Date.now();
    return this.latestMv.flatMap((mv, channel) =>
      mv === undefined || now - (this.lastReadingAtMs[channel] ?? now) >= this.silenceLimitMs ? [channel] : [],
    );
  }

  /**
   * Waits for every channel to report once; after the silence limit it stops
   * waiting. A broken channel (e.g. a board not yet on, or one that dropped
   * out) is marked in `broken` and reads the average of the working channels
   * until it reports again. Nothing is emitted until at least one channel
   * has reported.
   */
  private emitFrame(): void {
    const heard = this.latestMv.filter((mv): mv is number => mv !== undefined);
    if (heard.length === 0) return;
    const stillWaiting = Date.now() - this.startedAtMs < this.silenceLimitMs;
    if (heard.length < this.latestMv.length && stillWaiting) return;
    const broken = this.latestMv.map((_, channel) => this.standIns.includes(channel));
    const working = this.latestMv.filter((mv, channel): mv is number => mv !== undefined && !broken[channel]);
    // If every channel is broken, the last values heard are all there is.
    const fillFrom = working.length > 0 ? working : heard;
    const average = fillFrom.reduce((sum, mv) => sum + mv, 0) / fillFrom.length;
    const frame: Frame = {
      t: Date.now() - this.startedAtMs,
      channels: this.latestMv.map((mv, channel) => (broken[channel] ? average : (mv ?? average))),
      broken,
      activity: this.latestActivity.map((activity) => activity ?? 0),
      spikes: [...this.spikesSinceLastFrame],
    };
    this.spikesSinceLastFrame.fill(0);
    for (const cb of this.frameListeners) cb(frame);
  }

  private checkSilence(): void {
    const now = Date.now();
    this.options.channels.forEach((address, channel) => {
      const silentForMs = now - (this.lastReadingAtMs[channel] ?? now);
      if (silentForMs < this.silenceLimitMs || this.reportedSilence[channel]) return;
      // Report once per silence; the channel's next reading re-arms the check.
      this.reportedSilence[channel] = true;
      this.fail(
        new Error(
          `No ${address}/mv received on port ${this.port} for ${silentForMs} ms. ` +
            "Is that board on, and on the same network?",
        ),
      );
    });
  }

  private fail(error: Error): void {
    if (this.errorListeners.length === 0) throw error;
    for (const cb of this.errorListeners) cb(error);
  }
}
