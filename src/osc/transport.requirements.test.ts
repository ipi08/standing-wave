// Tests for OscSender over localhost (listening port picked by the OS):
// delivery, broadcast, closing twice, network errors as failed sends, and
// invalid ports refused.
import { createSocket } from "node:dgram";
import { decode } from "node-osc";
import { afterEach, describe, expect, it } from "vitest";
import type { OscMessageSpec } from "./messages.js";
import { OscSender } from "./sender.js";

const HOST = "127.0.0.1";
const OUTPUTS: OscMessageSpec = { address: "/standing-wave-machine/chorus", length: 6 };
const sixValues = [0, 1, 0.25, 0.5, 0.75, 1];

describe("over localhost", () => {
  const open: { close(): Promise<void> }[] = [];
  const track = <T extends { close(): Promise<void> }>(thing: T): T => {
    open.push(thing);
    return thing;
  };

  afterEach(async () => {
    await Promise.all(open.splice(0).map((thing) => thing.close()));
  });

  it("delivers the address and values to a listener on the port", async () => {
    const listener = createSocket("udp4");
    track({ close: () => new Promise<void>((resolve) => listener.close(() => resolve())) });
    await new Promise<void>((resolve) => listener.bind(0, HOST, resolve));
    const arrived = new Promise<{ address: string; args: { value: number }[] }>((resolve) =>
      listener.once("message", (packet) => resolve(decode(packet) as { address: string; args: { value: number }[] })),
    );
    await track(new OscSender(OUTPUTS, listener.address().port, HOST)).send(sixValues);
    const message = await arrived;
    expect(message.address).toBe("/standing-wave-machine/chorus");
    expect(message.args.map((arg) => arg.value)).toEqual(sixValues);
  });

  it("can send to a broadcast address, so anyone on the network listening on the port receives it", async () => {
    await expect(track(new OscSender(OUTPUTS, 7400, "255.255.255.255")).send(sixValues)).resolves.toBeUndefined();
  });

  it("can be closed twice, e.g. when a replay ends just as Ctrl-C is pressed", async () => {
    const sender = new OscSender(OUTPUTS, 7400, HOST);
    await sender.send(sixValues);
    await sender.close();
    await expect(sender.close()).resolves.toBeUndefined();
  });

  it("turns a network error into a failed send, rather than crashing or hanging", async () => {
    const sender = track(new OscSender(OUTPUTS, 7400, HOST));
    await sender.send(sixValues);
    // Stands in for the OS refusing the socket (e.g. broadcast not allowed on this network).
    (sender as unknown as { socket: { emit(event: string, error: Error): void } }).socket.emit("error", new Error("network refused"));
    await expect(sender.send(sixValues)).rejects.toThrow(/network refused/);
  });

  it("refuses an invalid port before opening anything", () => {
    expect(() => new OscSender(OUTPUTS, 0, HOST)).toThrow(RangeError);
    expect(() => new OscSender(OUTPUTS, 70_000, HOST)).toThrow(RangeError);
  });
});
