// Tests for SuperColliderLink against a stand-in SuperCollider on localhost:
// params delivered, no error while heartbeats confirm arrival or while idle,
// one error when SuperCollider runs but receives nothing, and one error when
// heartbeats stop.
import { Client } from "node-osc";
import { afterEach, describe, expect, it, vi } from "vitest";
import { SUPERCOLLIDER_HEARTBEAT, buildFloatMessage, mossParams } from "./messages.js";
import { OscReceiver } from "./receiver.js";
import { SuperColliderLink } from "./supercollider-link.js";

const HOST = "127.0.0.1";
const HEARTBEAT_INTERVAL_MS = 1_000;
const params = [0, 1, 0.25, 0.5, 0.75, 1];

describe("SuperColliderLink", () => {
  const open: { close(): Promise<void> }[] = [];
  const track = <T extends { close(): Promise<void> }>(thing: T): T => {
    open.push(thing);
    return thing;
  };

  afterEach(async () => {
    vi.useRealTimers();
    await Promise.all(open.splice(0).map((thing) => thing.close()));
  });

  /** A stand-in for moss.scd's /moss/params listener, plus a link pointed at it. */
  async function connect(): Promise<{ link: SuperColliderLink; superCollider: OscReceiver; errors: Error[] }> {
    const superCollider = track(new OscReceiver(mossParams(6), 0, { host: HOST, silenceLimitMs: 60_000 }));
    await superCollider.start();
    const link = track(new SuperColliderLink({
        host: HOST,
        paramsPort: superCollider.port,
        paramCount: 6,
        heartbeatPort: 0,
        heartbeatIntervalMs: HEARTBEAT_INTERVAL_MS,
      }),
    );
    const errors: Error[] = [];
    link.onError((error) => errors.push(error));
    await link.start();
    return { link, superCollider, errors };
  }

  /** Sends heartbeats as moss.scd would and waits until the link has handled them all. */
  async function heartbeats(link: SuperColliderLink, paramsReceivedEach: number[]): Promise<void> {
    let handled = 0;
    const allHandled = new Promise<void>((resolve) =>
      link.onHeartbeat(() => {
        if (++handled === paramsReceivedEach.length) resolve();
      }),
    );
    const client = new Client("127.0.0.1", link.heartbeatPort);
    for (const count of paramsReceivedEach) await client.send(buildFloatMessage(SUPERCOLLIDER_HEARTBEAT, [count]));
    await client.close();
    await allHandled;
  }

  it("delivers /moss/params to SuperCollider", async () => {
    const { link, superCollider } = await connect();
    const arrived = new Promise<number[]>((resolve) => superCollider.onValues(resolve));
    await link.send(params);
    expect(await arrived).toEqual(params);
  });

  it("stays quiet while heartbeats confirm params are arriving", async () => {
    const { link, errors } = await connect();
    await link.send(params);
    await heartbeats(link, [20, 20, 20, 20, 20, 20]);
    expect(errors).toEqual([]);
  });

  it("stays quiet when nothing is being sent", async () => {
    const { link, errors } = await connect();
    await heartbeats(link, [0, 0, 0, 0, 0, 0]);
    expect(errors).toEqual([]);
  });

  it("reports once when SuperCollider runs but receives nothing that is sent", async () => {
    const { link, errors } = await connect();
    await link.send(params);
    await heartbeats(link, [0, 0, 0, 0]);
    expect(errors).toEqual([]);
    await heartbeats(link, [0, 0]);
    expect(errors).toHaveLength(1);
    expect(errors[0]?.message).toMatch(/running but has received no \/moss\/params .* port \d+/);
  });

  it("reports when heartbeats stop", async () => {
    vi.useFakeTimers({ toFake: ["setInterval", "clearInterval", "Date"] });
    const { errors } = await connect();
    vi.advanceTimersByTime(6_000);
    expect(errors).toHaveLength(1);
    expect(errors[0]?.message).toMatch(/No \/moss\/alive .* Is SuperCollider running audio\/moss\.scd\?/);
  });
});
