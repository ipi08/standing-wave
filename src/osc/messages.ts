// OSC message definitions and the pure functions that build and check them:
// MOSS_PARAMS, WEKINATOR_INPUTS/OUTPUTS, SUPERCOLLIDER_HEARTBEAT, checkPort,
// buildFloatMessage, readFloatMessage. No sockets, timers or engine imports.
import { Message, decode } from "node-osc";
import { N_MEASUREMENTS, N_OUTPUTS } from "../constants.js";

/** What a message must look like: its address and how many numbers it carries. */
export type OscMessageSpec = { address: string; length: number };

/** Sound parameters, 0–1, sent to SuperCollider. */
export const MOSS_PARAMS: OscMessageSpec = { address: "/moss/params", length: N_OUTPUTS };
/** Measurements sent to Wekinator. */
export const WEKINATOR_INPUTS: OscMessageSpec = { address: "/wek/inputs", length: N_MEASUREMENTS };
/** Predictions coming back from Wekinator. */
export const WEKINATOR_OUTPUTS: OscMessageSpec = { address: "/wek/outputs", length: N_OUTPUTS };
/** moss.scd's heartbeat: how many /moss/params it received in the last interval. */
export const SUPERCOLLIDER_HEARTBEAT: OscMessageSpec = { address: "/moss/alive", length: 1 };

/** Throws unless `port` is a usable UDP port; 0 ("any free port") only if `allowAnyPort`. */
export function checkPort(port: number, allowAnyPort = false): void {
  const lowest = allowAnyPort ? 0 : 1;
  if (!Number.isInteger(port) || port < lowest || port > 65_535) {
    throw new RangeError(`OSC port must be an integer ${lowest}–65535, got ${port}`);
  }
}

function checkValues(spec: OscMessageSpec, values: readonly unknown[]): asserts values is number[] {
  if (values.length !== spec.length) {
    throw new Error(`${spec.address} needs ${spec.length} values, got ${values.length}`);
  }
  const badIndex = values.findIndex((value) => typeof value !== "number" || !Number.isFinite(value));
  if (badIndex !== -1) {
    throw new Error(`${spec.address} value ${badIndex} is not a finite number: ${String(values[badIndex])}`);
  }
}

/**
 * Builds a message whose values are all typed as OSC floats. node-osc would
 * otherwise send whole numbers such as 0 and 1 as integers, which
 * SuperCollider and Wekinator do not treat as the same thing.
 */
export function buildFloatMessage(spec: OscMessageSpec, values: readonly number[]): Message {
  checkValues(spec, values);
  const message = new Message(spec.address);
  for (const value of values) message.append({ type: "float", value });
  return message;
}

type DecodedMessage = { oscType: "message"; address: string; args: { value: unknown }[] };

function isDecodedMessage(packet: unknown): packet is DecodedMessage {
  if (typeof packet !== "object" || packet === null) return false;
  const candidate = packet as Partial<DecodedMessage>;
  return candidate.oscType === "message" && typeof candidate.address === "string" && Array.isArray(candidate.args);
}

/** Decodes a received UDP packet and checks it matches `spec`; returns its numbers. */
export function readFloatMessage(spec: OscMessageSpec, packet: Buffer): number[] {
  let decoded: unknown;
  try {
    decoded = decode(packet);
  } catch (error) {
    throw new Error(`Malformed OSC packet while expecting ${spec.address}: ${(error as Error).message}`);
  }
  if (!isDecodedMessage(decoded)) {
    throw new Error(`Expected a single OSC message on ${spec.address}, got a bundle or unknown packet`);
  }
  if (decoded.address !== spec.address) {
    throw new Error(`Expected address ${spec.address}, got ${decoded.address}`);
  }
  const values = decoded.args.map((arg) => arg.value);
  checkValues(spec, values);
  return values;
}
