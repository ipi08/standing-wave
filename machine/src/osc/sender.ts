// OscSender: sends one kind of OSC message (a fixed address and value count)
// to one host and UDP port, every value typed as a float. The host may be a
// broadcast address. Fails loudly on a bad port, wrong-shaped values or a
// network error (as a rejected send, never a crash). No engine imports.
import { createSocket, type Socket } from "node:dgram";
import { encode } from "node-osc";
import { buildFloatMessage, checkPort, type OscMessageSpec } from "./messages.js";

/** Sends one kind of message to one host and port. */
export class OscSender {
  private readonly socket: Socket = createSocket("udp4");
  private bound: Promise<void> | undefined;
  /** A network error the socket reported; every later send fails with it. */
  private broken: Error | undefined;
  private closed: Promise<void> | undefined;

  constructor(
    private readonly spec: OscMessageSpec,
    readonly port: number,
    readonly host: string,
  ) {
    checkPort(port);
    this.socket.on("error", (error) => {
      this.broken = error;
    });
  }

  /** Rejects if the values have the wrong shape or the network refuses the send. */
  async send(values: readonly number[]): Promise<void> {
    const packet = encode(buildFloatMessage(this.spec, values));
    if (this.broken) throw this.broken;
    // Broadcast must be switched on after binding; it is harmless for a single host.
    this.bound ??= new Promise((resolve, reject) => {
      this.socket.once("error", reject);
      this.socket.bind(() => {
        this.socket.off("error", reject);
        resolve(this.socket.setBroadcast(true));
      });
    });
    await this.bound;
    await new Promise<void>((resolve, reject) =>
      this.socket.send(packet, this.port, this.host, (error) => (error ? reject(error) : resolve())),
    );
  }

  /** Safe to call more than once. */
  close(): Promise<void> {
    this.closed ??= new Promise<void>((resolve) => {
      try {
        this.socket.close(() => resolve());
      } catch {
        resolve(); // never opened, or already closed
      }
    });
    return this.closed;
  }
}
