// Tests for the LilyGo's OSC input: each kind of message read from fake
// packets, unexpected ones refused, and OscSource over localhost turning mv
// messages into one-channel Frames with the latest activity and spikes kept.
import { Client, Message, encode } from "node-osc";
import { afterEach, describe, expect, it } from "vitest";
import { OscSource, readBoardMessage } from "./osc-source.js";
import type { Frame } from "./types.js";

const PREFIX = "/sw/001";

describe("readBoardMessage", () => {
  it("reads a voltage, an activity and a spike", () => {
    expect(readBoardMessage(PREFIX, encode(new Message("/sw/001/mv", 551.25)))).toEqual({ kind: "mv", value: 551.25 });
    expect(readBoardMessage(PREFIX, encode(new Message("/sw/001/act", 0.5)))).toEqual({ kind: "act", value: 0.5 });
    expect(readBoardMessage(PREFIX, encode(new Message("/sw/001/spike", 1)))).toEqual({ kind: "spike" });
  });

  it.each([
    ["another board", encode(new Message("/sw/002/mv", 550)), /unexpected address \/sw\/002\/mv/],
    ["no value", encode(new Message("/sw/001/mv")), /needs one number/],
    ["a string value", encode(new Message("/sw/001/act", "x")), /needs one number/],
    ["garbage bytes", Buffer.from("not osc at all"), /Malformed OSC packet/],
  ])("refuses %s", (_, packet, error) => {
    expect(() => readBoardMessage(PREFIX, packet)).toThrow(error);
  });
});

describe("OscSource over localhost", () => {
  let source: OscSource | undefined;
  let client: Client | undefined;
  afterEach(async () => {
    source?.stop();
    await client?.close();
  });

  const send = (address: string, value: number): Promise<void> =>
    new Promise((resolve) => client?.send(new Message(address, value), () => resolve()));

  it("turns each mv message into a one-channel Frame, keeping the latest activity and counting spikes", async () => {
    source = new OscSource({ host: "127.0.0.1", port: 0, addressPrefix: PREFIX });
    const frames: Frame[] = [];
    let spikes = 0;
    source.onFrame((frame) => frames.push(frame));
    source.onSpike(() => spikes++);
    await source.listening();
    client = new Client("127.0.0.1", source.port);

    expect(source.latestActivity).toBeUndefined();
    await send("/sw/001/act", 0.25);
    await send("/sw/001/spike", 1);
    await send("/sw/001/mv", 550.5);
    await expect.poll(() => frames.length).toBe(1);

    expect(frames[0]?.channels).toEqual([550.5]);
    expect(frames[0]?.t).toBeGreaterThanOrEqual(0);
    expect(source.latestActivity).toBe(0.25);
    expect(spikes).toBe(1);
  });

  it("reports an unexpected message as an error and carries on", async () => {
    source = new OscSource({ host: "127.0.0.1", port: 0, addressPrefix: PREFIX });
    const errors: Error[] = [];
    source.onError((error) => errors.push(error));
    await source.listening();
    client = new Client("127.0.0.1", source.port);
    await send("/other", 1);
    await expect.poll(() => errors.length).toBe(1);
    expect(errors[0]?.message).toMatch(/unexpected address \/other/);
  });
});
