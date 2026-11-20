// Tests for OscSender and OscReceiver over localhost (ports picked by the OS):
// delivery, wrong-shaped messages reported, a taken port refused, invalid
// ports refused, and silence reported once with its hint.
import { Client } from "node-osc";
import { afterEach, describe, expect, it, vi } from "vitest";
import { wekinatorOutputs, type OscMessageSpec } from "./messages.js";
import { OscReceiver } from "./receiver.js";
import { OscSender } from "./sender.js";

const HOST = "127.0.0.1";
const OUTPUTS: OscMessageSpec = { address: "/moss/outputs", length: 6 };
const WEKINATOR_OUTPUTS = wekinatorOutputs(6);
const sixValues = [0, 1, 0.25, 0.5, 0.75, 1];

describe("over localhost", () => {
  const open: { close(): Promise<void> }[] = [];
  const track = <T extends { close(): Promise<void> }>(thing: T): T => {
    open.push(thing);
    return thing;
  };

  afterEach(async () => {
    vi.useRealTimers();
    await Promise.all(open.splice(0).map((thing) => thing.close()));
  });

  async function listening(): Promise<OscReceiver> {
    const receiver = track(new OscReceiver(WEKINATOR_OUTPUTS, 0, { host: HOST }));
    await receiver.start();
    return receiver;
  }

  it("delivers values from an OscSender to an OscReceiver", async () => {
    const receiver = await listening();
    const arrived = new Promise<number[]>((resolve) => receiver.onValues(resolve));
    await track(new OscSender(WEKINATOR_OUTPUTS, receiver.port, HOST)).send(sixValues);
    expect(await arrived).toEqual(sixValues);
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

  it("reports a wrong-shaped message as an error", async () => {
    const receiver = await listening();
    const failed = new Promise<Error>((resolve) => receiver.onError(resolve));
    const client = new Client("127.0.0.1", receiver.port);
    await client.send("/wek/outputs", 0.5, 0.5);
    await client.close();
    expect((await failed).message).toMatch(/needs 6 values, got 2/);
  });

  it("refuses to start on a port another listener already has", async () => {
    const first = await listening();
    const second = track(new OscReceiver(WEKINATOR_OUTPUTS, first.port, { host: HOST }));
    await expect(second.start()).rejects.toThrow(/already in use/);
    open.pop();
  });

  it("refuses an invalid port before opening anything", () => {
    expect(() => new OscSender(OUTPUTS, 0, HOST)).toThrow(RangeError);
    expect(() => new OscReceiver(OUTPUTS, 70_000, { host: HOST })).toThrow(RangeError);
  });

  it("reports silence once after the limit, with the hint", async () => {
    vi.useFakeTimers({ toFake: ["setInterval", "clearInterval", "Date"] });
    const receiver = track(
      new OscReceiver(WEKINATOR_OUTPUTS, 0, { host: HOST, silenceHint: "Is Wekinator running and in Run mode?" }),
    );
    const errors: Error[] = [];
    receiver.onError((error) => errors.push(error));
    await receiver.start();

    vi.advanceTimersByTime(4_000);
    expect(errors).toHaveLength(0);
    vi.advanceTimersByTime(2_000);
    expect(errors).toHaveLength(1);
    expect(errors[0]?.message).toMatch(/No \/wek\/outputs received on port \d+ for \d+ ms\. Is Wekinator running/);
    vi.advanceTimersByTime(10_000);
    expect(errors).toHaveLength(1);
  });
});
