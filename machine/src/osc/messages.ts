// OSC message shape and the pure functions that build and check outgoing
// messages: checkPort and buildFloatMessage. Message lengths are passed in, not
// read from config. No sockets, timers or engine imports.
import { Message } from "node-osc";

/** What a message must look like: its address and how many numbers it carries. */
export type OscMessageSpec = { address: string; length: number };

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
 * receivers such as Max do not always treat as the same thing.
 */
export function buildFloatMessage(spec: OscMessageSpec, values: readonly number[]): Message {
  checkValues(spec, values);
  const message = new Message(spec.address);
  for (const value of values) message.append({ type: "float", value });
  return message;
}
