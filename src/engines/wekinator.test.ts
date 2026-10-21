// Tests for WekinatorEngine against a stand-in Wekinator on localhost (ports
// picked by the OS): measurements arrive as /wek/inputs, replies on /wek/outputs
// come back as outputs, and a wrong-shaped reply is reported as an error.
import { Client } from "node-osc";
import { afterEach, describe, expect, it } from "vitest";
import { N_MEASUREMENTS, N_OUTPUTS } from "../test-support/fixed-constants.js";
import { OscReceiver, WEKINATOR_INPUTS, WEKINATOR_OUTPUTS, buildFloatMessage } from "../osc/index.js";
import { WekinatorEngine } from "./wekinator.js";

describe("WekinatorEngine", () => {
  const open: { close(): Promise<void> }[] = [];
  afterEach(async () => {
    await Promise.all(open.splice(0).map((thing) => thing.close()));
  });

  async function connect(): Promise<{ engine: WekinatorEngine; wekinator: OscReceiver }> {
    const wekinator = new OscReceiver(WEKINATOR_INPUTS, 0, { silenceLimitMs: 60_000 });
    open.push(wekinator);
    await wekinator.start();
    const engine = new WekinatorEngine({ inputPort: wekinator.port, outputPort: 0, silenceLimitMs: 60_000 });
    open.push(engine);
    await engine.start();
    return { engine, wekinator };
  }

  async function reply(port: number, values: number[], spec = WEKINATOR_OUTPUTS): Promise<void> {
    const client = new Client("127.0.0.1", port);
    await client.send(buildFloatMessage({ ...spec, length: values.length }, values));
    await client.close();
  }

  it("sends measurements to Wekinator as /wek/inputs", async () => {
    const { engine, wekinator } = await connect();
    const arrived = new Promise<number[]>((resolve) => wekinator.onValues(resolve));
    const measurements = Array.from({ length: N_MEASUREMENTS }, (_, index) => index / 10);
    await engine.send(measurements);
    (await arrived).forEach((value, index) => expect(value).toBeCloseTo(measurements[index] ?? NaN, 6));
  });

  it("passes Wekinator's /wek/outputs on as outputs", async () => {
    const { engine } = await connect();
    const outputs = new Promise<number[]>((resolve) => engine.onOutputs(resolve));
    await reply(engine.outputPort, [0.5, 0.25, 1, 0, 0.75, 0.5]);
    expect(await outputs).toEqual([0.5, 0.25, 1, 0, 0.75, 0.5]);
  });

  it("reports a reply with the wrong number of outputs", async () => {
    const { engine } = await connect();
    const failed = new Promise<Error>((resolve) => engine.onError(resolve));
    await reply(engine.outputPort, [0.5, 0.5]);
    expect((await failed).message).toMatch(new RegExp(`needs ${N_OUTPUTS} values, got 2`));
  });
});
