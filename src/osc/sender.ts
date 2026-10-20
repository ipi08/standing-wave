// OscSender: sends one kind of OSC message (a fixed address and value count)
// to one UDP port, every value typed as a float. Fails loudly on a bad port or
// wrong-shaped values. No engine imports.
import { Client } from "node-osc";
import { OSC_HOST } from "../constants.js";
import { buildFloatMessage, checkPort, type OscMessageSpec } from "./messages.js";

/** Sends one kind of message to one port. */
export class OscSender {
  private readonly client: Client;

  constructor(
    private readonly spec: OscMessageSpec,
    readonly port: number,
    readonly host: string = OSC_HOST,
  ) {
    checkPort(port);
    this.client = new Client(host, port);
  }

  /** Rejects if the values have the wrong shape or the socket fails. */
  async send(values: readonly number[]): Promise<void> {
    await this.client.send(buildFloatMessage(this.spec, values));
  }

  async close(): Promise<void> {
    await this.client.close();
  }
}
