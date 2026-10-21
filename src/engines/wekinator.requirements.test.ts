// Tests for WekinatorEngine against a stand-in Wekinator on localhost (ports
// picked by the OS): measurements arrive as /wek/inputs, replies on
// /wek/outputs come back as outputs clamped to 0-1, and a wrong-shaped reply
// is reported as an error. Also clampOutputs.
import { Client } from "node-osc";
import { afterEach, describe, expect, it } from "vitest";
import { OscReceiver, buildFloatMessage, wekinatorInputs, wekinatorOutputs } from "../osc/index.js";
import { WekinatorEngine, clampOutputs } from "./wekinator.js";

const HOST = "127.0.0.1";
const INPUT_COUNT = 3;
const OUTPUT_COUNT = 6;

describe("WekinatorEngine", () => {
  const open: { close(): Promise<void> }[] = [];
  afterEach(async () => {
    await Promise.all(open.splice(0).map((thing) => thing.close()));
  });

  async function connect(): Promise<{ engine: WekinatorEngine; wekinator: OscReceiver }> {
    const wekinator = new OscReceiver(wekinatorInputs(INPUT_COUNT), 0, { host: HOST, silenceLimitMs: 60_000 });
    open.push(wekinator);
    await wekinator.start();
    const engine = new WekinatorEngine({
      host: HOST,
      inputPort: wekinator.port,
      outputPort: 0,
      inputCount: INPUT_COUNT,
      outputCount: OUTPUT_COUNT,
      silenceLimitMs: 60_000,
    });
    open.push(engine);
    await engine.start();
    return { engine, wekinator };
  }

  async function reply(port: number, values: number[]): Promise<void> {
    const client = new Client(HOST, port);
    await client.send(buildFloatMessage(wekinatorOutputs(values.length), values));
    await client.close();
  }

  it("sends measurements to Wekinator as /wek/inputs", async () => {
    const { engine, wekinator } = await connect();
    const arrived = new Promise<number[]>((resolve) => wekinator.onValues(resolve));
    const measurements = [0.1, 0.2, 0.3];
    await engine.send(measurements);
    (await arrived).forEach((value, index) => expect(value).toBeCloseTo(measurements[index] ?? NaN, 6));
  });

  it("passes Wekinator's /wek/outputs on as outputs, clamped to 0-1", async () => {
    const { engine } = await connect();
    const outputs = new Promise<number[]>((resolve) => engine.onOutputs(resolve));
    await reply(engine.outputPort, [-0.5, 0.25, 1, 0, 1.5, 0.5]);
    expect(await outputs).toEqual([0, 0.25, 1, 0, 1, 0.5]);
  });

  it("reports a reply with the wrong number of outputs", async () => {
    const { engine } = await connect();
    const failed = new Promise<Error>((resolve) => engine.onError(resolve));
    await reply(engine.outputPort, [0.5, 0.5]);
    expect((await failed).message).toMatch(/needs 6 values, got 2/);
  });
});

describe("clampOutputs", () => {
  it("keeps every value between 0 and 1", () => {
    expect(clampOutputs([-1, 0.3, 2])).toEqual([0, 0.3, 1]);
  });
});
