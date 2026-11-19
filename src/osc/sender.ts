// OscSender: sends one kind of OSC message (a fixed address and value count)
// to one host and UDP port, every value typed as a float. The host may be a
// broadcast address, reaching every listener on the network. Fails loudly on
// a bad port or wrong-shaped values. No engine imports.
import { createSocket, type Socket } from "node:dgram";
import { encode } from "node-osc";
import { buildFloatMessage, checkPort, type OscMessageSpec } from "./messages.js";

/** Sends one kind of message to one host and port. */
export class OscSender {
  private readonly socket: Socket = createSocket("udp4");
  private bound: Promise<void> | undefined;

  constructor(
    private readonly spec: OscMessageSpec,
    readonly port: number,
    readonly host: string,
  ) {
    checkPort(port);
  }

  /** Rejects if the values have the wrong shape or the socket fails. */
  async send(values: readonly number[]): Promise<void> {
    const packet = encode(buildFloatMessage(this.spec, values));
    // Broadcast must be switched on after binding; it is harmless for a single host.
    this.bound ??= new Promise((resolve) => this.socket.bind(() => resolve(this.socket.setBroadcast(true))));
    await this.bound;
    await new Promise<void>((resolve, reject) =>
      this.socket.send(packet, this.port, this.host, (error) => (error ? reject(error) : resolve())),
    );
  }

  async close(): Promise<void> {
    await new Promise<void>((resolve) => this.socket.close(() => resolve()));
  }
}
