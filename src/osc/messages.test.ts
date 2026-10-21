// Tests for OSC message shape: addresses and lengths, every value an OSC float
// (read from the encoded bytes, including whole numbers), and loud refusal of
// bad values or wrong-shaped received packets. No sockets.
import { Bundle, Message, encode } from "node-osc";
import { describe, expect, it } from "vitest";
import { N_MEASUREMENTS, N_OUTPUTS } from "../test-support/fixed-constants.js";
import {
  MOSS_PARAMS,
  SUPERCOLLIDER_HEARTBEAT,
  WEKINATOR_INPUTS,
  WEKINATOR_OUTPUTS,
  buildFloatMessage,
  checkPort,
  readFloatMessage,
} from "./messages.js";

/** Reads a null-terminated OSC string; OSC pads each string to a multiple of 4 bytes. */
function readOscString(bytes: Buffer, offset: number): { text: string; next: number } {
  const end = bytes.indexOf(0, offset);
  return { text: bytes.toString("ascii", offset, end), next: offset + Math.ceil((end - offset + 1) / 4) * 4 };
}

/** The address and type-tag string (e.g. ",ffffff") exactly as they go over the wire. */
function wireFormat(message: Message): { address: string; typeTags: string } {
  const bytes = encode(message);
  const address = readOscString(bytes, 0);
  return { address: address.text, typeTags: readOscString(bytes, address.next).text };
}

const sixValues = [0, 1, 0.25, 0.5, 0.75, 1];

describe("message definitions", () => {
  it("match the addresses and lengths SuperCollider and Wekinator expect", () => {
    expect(MOSS_PARAMS).toEqual({ address: "/moss/params", length: N_OUTPUTS });
    expect(WEKINATOR_INPUTS).toEqual({ address: "/wek/inputs", length: N_MEASUREMENTS });
    expect(WEKINATOR_OUTPUTS).toEqual({ address: "/wek/outputs", length: N_OUTPUTS });
    expect(SUPERCOLLIDER_HEARTBEAT).toEqual({ address: "/moss/alive", length: 1 });
  });
});

describe("buildFloatMessage", () => {
  it("sends the address and one OSC float per value, including whole numbers like 0 and 1", () => {
    expect(wireFormat(buildFloatMessage(MOSS_PARAMS, sixValues))).toEqual({
      address: "/moss/params",
      typeTags: `,${"f".repeat(N_OUTPUTS)}`,
    });
  });

  it("round-trips the values at float precision", () => {
    const values = Array.from({ length: N_MEASUREMENTS }, (_, index) => (index + 1) / 10);
    const received = readFloatMessage(WEKINATOR_INPUTS, encode(buildFloatMessage(WEKINATOR_INPUTS, values)));
    received.forEach((value, index) => expect(value).toBeCloseTo(values[index] ?? NaN, 6));
  });

  it.each([
    ["too few values", [0, 0, 0, 0, 0], /needs 6 values, got 5/],
    ["too many values", [0, 0, 0, 0, 0, 0, 0], /needs 6 values, got 7/],
    ["NaN", [0, 0, NaN, 0, 0, 0], /value 2 is not a finite number/],
    ["Infinity", [0, 0, 0, 0, 0, Infinity], /value 5 is not a finite number/],
  ])("refuses %s", (_, values, error) => {
    expect(() => buildFloatMessage(MOSS_PARAMS, values)).toThrow(error);
  });
});

describe("readFloatMessage", () => {
  it.each([
    ["the wrong address", encode(new Message("/wek/other", ...sixValues)), /Expected address \/wek\/outputs/],
    ["the wrong length", encode(new Message("/wek/outputs", 0.5, 0.5)), /needs 6 values, got 2/],
    ["a string value", encode(new Message("/wek/outputs", 0, 0, "x", 0, 0, 0)), /value 2 is not a finite number/],
    ["a bundle", encode(new Bundle(["/wek/outputs", ...sixValues])), /got a bundle/],
    ["garbage bytes", Buffer.from("not osc at all"), /Malformed OSC packet/],
  ])("refuses %s", (_, packet, error) => {
    expect(() => readFloatMessage(WEKINATOR_OUTPUTS, packet)).toThrow(error);
  });
});

describe("checkPort", () => {
  it("accepts 1–65535, and 0 only when any free port is allowed", () => {
    expect(() => checkPort(57120)).not.toThrow();
    expect(() => checkPort(0, true)).not.toThrow();
    for (const port of [0, -1, 65_536, 6448.5, NaN]) expect(() => checkPort(port)).toThrow(RangeError);
  });
});
