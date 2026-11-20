// Tests for the live boards' OSC input: each kind of message read from fake
// packets and matched to its configured channel, unexpected ones refused, and
// OscSource over localhost turning the channels' latest mV into Frames at a
// steady rate, with each channel's activity and spikes kept.
import { Client, Message, encode } from "node-osc";
import { afterEach, describe, expect, it } from "vitest";
import { OscSource, readBoardMessage } from "./osc-source.js";
import type { Frame } from "./types.js";

const CHANNELS = ["/sw/001", "/sw/002a", "/sw/002b"];

describe("readBoardMessage", () => {
  it("reads a voltage, an activity and a spike, naming the channel by its place in the list", () => {
    expect(readBoardMessage(CHANNELS, encode(new Message("/sw/001/mv", 551.25)))).toEqual({
      channel: 0,
      kind: "mv",
      value: 551.25,
    });
    expect(readBoardMessage(CHANNELS, encode(new Message("/sw/002b/act", 0.5)))).toEqual({
      channel: 2,
      kind: "act",
      value: 0.5,
    });
    expect(readBoardMessage(CHANNELS, encode(new Message("/sw/002a/spike", 1)))).toEqual({ channel: 1, kind: "spike" });
  });

  it("ignores kinds of message it is told to, even for a whole board rather than one channel", () => {
    expect(readBoardMessage(CHANNELS, encode(new Message("/sw/002/scene", 2)), ["scene"])).toEqual({ kind: "ignored" });
    expect(readBoardMessage(CHANNELS, encode(new Message("/sw/001/scene", 1)), ["scene"])).toEqual({ kind: "ignored" });
  });

  it.each([
    ["a channel that is not configured", encode(new Message("/sw/003a/mv", 550)), /unexpected address \/sw\/003a\/mv/],
    ["an unknown kind", encode(new Message("/sw/001/temp", 20)), /unexpected address \/sw\/001\/temp/],
    ["no value", encode(new Message("/sw/001/mv")), /needs one number/],
    ["a string value", encode(new Message("/sw/001/act", "x")), /needs one number/],
    ["garbage bytes", Buffer.from("not osc at all"), /Malformed OSC packet/],
  ])("refuses %s", (_, packet, error) => {
    expect(() => readBoardMessage(CHANNELS, packet)).toThrow(error);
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

  async function listening(silenceLimitMs?: number, quietChannels?: "fillIn" | "zero"): Promise<OscSource> {
    source = new OscSource({
      host: "127.0.0.1",
      port: 0,
      channels: CHANNELS,
      readingIntervalMs: 20,
      silenceLimitMs,
      quietChannels,
    });
    await source.listening();
    client = new Client("127.0.0.1", source.port);
    return source;
  }

  it("emits Frames at the reading interval, each channel holding its latest mV, once every channel has reported", async () => {
    const live = await listening();
    const frames: Frame[] = [];
    live.onFrame((frame) => frames.push(frame));

    await send("/sw/001/mv", 550);
    await send("/sw/002a/mv", 551);
    await new Promise((resolve) => setTimeout(resolve, 80));
    expect(frames).toEqual([]); // /sw/002b has not reported yet

    await send("/sw/002b/mv", 552);
    await expect.poll(() => frames.length).toBeGreaterThanOrEqual(2);
    expect(frames[0]?.channels).toEqual([550, 551, 552]);

    await send("/sw/002a/mv", 549);
    await expect.poll(() => frames.at(-1)?.channels).toEqual([550, 549, 552]);
    const times = frames.map((frame) => frame.t);
    expect(times).toEqual([...times].sort((a, b) => a - b));
  });

  it("stops waiting for channels that never report after the silence limit, standing in the others' average for them", async () => {
    const live = await listening(150);
    live.onError(() => {}); // the never-heard channel is reported; that is tested below
    const frames: Frame[] = [];
    live.onFrame((frame) => frames.push(frame));
    const keepTalking = setInterval(() => void send("/sw/001/mv", 550).then(() => send("/sw/002a/mv", 560)), 30);
    await expect.poll(() => frames.length, { timeout: 2_000 }).toBeGreaterThanOrEqual(1);
    expect(frames[0]?.channels).toEqual([550, 560, 555]);
    expect(live.standIns).toEqual([2]);

    await send("/sw/002b/mv", 552);
    await expect.poll(() => frames.at(-1)?.channels).toEqual([550, 560, 552]);
    expect(live.standIns).toEqual([]);
    clearInterval(keepTalking);
  });

  it("carries each channel's latest activity and the spikes since the previous Frame in every Frame", async () => {
    const live = await listening();
    const frames: Frame[] = [];
    live.onFrame((frame) => frames.push(frame));
    await send("/sw/002b/act", 0.25);
    await send("/sw/002a/spike", 1);
    for (const channel of CHANNELS) await send(`${channel}/mv`, 550);
    await expect.poll(() => frames.length).toBeGreaterThanOrEqual(2);
    expect(frames[0]?.activity).toEqual([0, 0, 0.25]);
    expect(frames[0]?.spikes).toEqual([0, 1, 0]);
    expect(frames[1]?.spikes).toEqual([0, 0, 0]);
  });

  it("holds a channel that has gone quiet at its last value, and counts it as a stand-in until it reports again", async () => {
    const live = await listening(150);
    live.onError(() => {});
    const frames: Frame[] = [];
    live.onFrame((frame) => frames.push(frame));
    for (const channel of CHANNELS) await send(`${channel}/mv`, 550);
    await expect.poll(() => frames.length).toBeGreaterThanOrEqual(1);
    expect(live.standIns).toEqual([]);
    // Keep two channels talking; /sw/002b falls silent.
    const keepTalking = setInterval(() => void send("/sw/001/mv", 551).then(() => send("/sw/002a/mv", 552)), 30);
    await expect.poll(() => live.standIns, { timeout: 2_000 }).toEqual([2]);
    expect(frames.at(-1)?.channels).toEqual([551, 552, 550]);
    clearInterval(keepTalking);
  });

  it("with quietChannels \"zero\", reads 0 mV for a channel never heard from or gone quiet", async () => {
    const live = await listening(150, "zero");
    live.onError(() => {});
    const frames: Frame[] = [];
    live.onFrame((frame) => frames.push(frame));
    const keepTalking = setInterval(() => void send("/sw/001/mv", 551).then(() => send("/sw/002a/mv", 552)), 30);
    await expect.poll(() => frames.at(-1)?.channels, { timeout: 2_000 }).toEqual([551, 552, 0]);
    expect(live.standIns).toEqual([2]);
    clearInterval(keepTalking);
  });

  it("keeps each channel's latest activity and reports spikes by channel", async () => {
    const live = await listening();
    const spikes: number[] = [];
    live.onSpike((channel) => spikes.push(channel));
    expect(live.latestActivity).toEqual([undefined, undefined, undefined]);

    await send("/sw/002b/act", 0.25);
    await send("/sw/002a/spike", 1);
    await expect.poll(() => spikes).toEqual([1]);
    expect(live.latestActivity).toEqual([undefined, undefined, 0.25]);
  });

  it("reports an unexpected address once, not on every message", async () => {
    const live = await listening();
    const errors: Error[] = [];
    live.onError((error) => errors.push(error));
    await send("/sw/009a/mv", 1);
    await send("/sw/009a/mv", 1);
    await send("/other", 1);
    await expect.poll(() => errors.length).toBe(2);
    expect(errors.map((error) => error.message)).toEqual([
      expect.stringMatching(/unexpected address \/sw\/009a\/mv/),
      expect.stringMatching(/unexpected address \/other/),
    ]);
  });

  it("names a channel that goes quiet", async () => {
    const live = await listening(100);
    const errors: Error[] = [];
    live.onError((error) => errors.push(error));
    await expect.poll(() => errors.map((error) => error.message).join("\n"), { timeout: 2_000 }).toMatch(/\/sw\/002b/);
  });
});
