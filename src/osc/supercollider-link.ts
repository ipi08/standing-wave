// SuperColliderLink: sends /moss/params to SuperCollider and listens for its
// /moss/alive heartbeat, which says how many /moss/params arrived in the last
// second. Fails loudly if SuperCollider goes quiet, or is running but not
// receiving what is sent (e.g. listening on another port). Is handed its
// host, ports and counts; no config or engine imports.
import { SUPERCOLLIDER_HEARTBEAT, mossParams } from "./messages.js";
import { DEFAULT_SILENCE_LIMIT_MS, OscReceiver } from "./receiver.js";
import { OscSender } from "./sender.js";

export type SuperColliderLinkOptions = {
  host: string;
  paramsPort: number;
  /** How many sound parameters each /moss/params carries. */
  paramCount: number;
  /** 0 picks any free port (for tests). */
  heartbeatPort: number;
  /** How often moss.scd sends /moss/alive. */
  heartbeatIntervalMs: number;
  silenceLimitMs?: number;
};

export class SuperColliderLink {
  /** One line for the terminal: where params go and where heartbeats arrive. */
  readonly description: string;
  readonly paramsPort: number;
  private readonly silenceLimitMs: number;
  private readonly heartbeatIntervalMs: number;
  private readonly sender: OscSender;
  private readonly heartbeat: OscReceiver;
  private readonly heartbeatListeners: ((paramsReceivedLastSecond: number) => void)[] = [];
  private readonly errorListeners: ((error: Error) => void)[] = [];
  private lastSentAtMs: number | undefined;
  private emptyHeartbeatsWhileSending = 0;
  private reportedNotReceiving = false;

  constructor(options: SuperColliderLinkOptions) {
    const { host, heartbeatPort } = options;
    this.paramsPort = options.paramsPort;
    this.heartbeatIntervalMs = options.heartbeatIntervalMs;
    this.silenceLimitMs = options.silenceLimitMs ?? DEFAULT_SILENCE_LIMIT_MS;
    this.sender = new OscSender(mossParams(options.paramCount), this.paramsPort, host);
    this.heartbeat = new OscReceiver(SUPERCOLLIDER_HEARTBEAT, heartbeatPort, {
      host,
      silenceLimitMs: this.silenceLimitMs,
      silenceHint: "Is SuperCollider running audio/moss.scd?",
    });
    this.heartbeat.onValues(([paramsReceived = 0]) => this.checkHeartbeat(paramsReceived));
    this.heartbeat.onError((error) => this.fail(error));
    this.description = `SuperCollider: /moss/params to ${host}:${this.paramsPort}, heartbeat on port ${heartbeatPort}`;
  }

  /** The port heartbeats are received on; differs from the requested one only when 0 was requested. */
  get heartbeatPort(): number {
    return this.heartbeat.port;
  }

  onHeartbeat(listener: (paramsReceivedLastSecond: number) => void): void {
    this.heartbeatListeners.push(listener);
  }

  /** With no error listener registered, errors are thrown, which stops the process. */
  onError(listener: (error: Error) => void): void {
    this.errorListeners.push(listener);
  }

  /** Starts listening for heartbeats; rejects if the heartbeat port is taken. */
  async start(): Promise<void> {
    await this.heartbeat.start();
  }

  async send(params: readonly number[]): Promise<void> {
    await this.sender.send(params);
    this.lastSentAtMs = Date.now();
  }

  async close(): Promise<void> {
    await Promise.all([this.sender.close(), this.heartbeat.close()]);
  }

  private checkHeartbeat(paramsReceived: number): void {
    // Params sent within two heartbeats count as "currently sending".
    const sendingRecently =
      this.lastSentAtMs !== undefined && Date.now() - this.lastSentAtMs < 2 * this.heartbeatIntervalMs;
    if (paramsReceived > 0 || !sendingRecently) {
      this.emptyHeartbeatsWhileSending = 0;
      this.reportedNotReceiving = false;
    } else {
      this.emptyHeartbeatsWhileSending++;
      const emptyForMs = this.emptyHeartbeatsWhileSending * this.heartbeatIntervalMs;
      if (emptyForMs >= this.silenceLimitMs && !this.reportedNotReceiving) {
        this.reportedNotReceiving = true;
        this.fail(
          new Error(
            `SuperCollider is running but has received no /moss/params for ${emptyForMs} ms, although they are ` +
              `being sent to port ${this.paramsPort}. Is moss.scd listening on ${this.paramsPort}? A second ` +
              `SuperCollider interpreter (e.g. the IDE's) may already hold that port.`,
          ),
        );
      }
    }
    for (const listener of this.heartbeatListeners) listener(paramsReceived);
  }

  private fail(error: Error): void {
    if (this.errorListeners.length === 0) throw error;
    for (const listener of this.errorListeners) listener(error);
  }
}
