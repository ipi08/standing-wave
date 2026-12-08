// Requirement tests for the delta in the river: batteries moving together are
// the river; a battery straying from it far beyond its own usual becomes a
// leader (rogue); batteries close to it in voltage and moving its way are
// pulled in and join, sooner for a stronger leader, or are captured when the
// leader passes them; deltas wash away, faster in a strong current; two leaders
// straying opposite ways pull apart. Conservative: nobody leads before the
// usual has been heard, and ordinary wandering never leads. Seeded; no timers.
import { describe, expect, it } from "vitest";
import { gaussian, rng } from "./signal/random.js";
import { Delta, DELTA_BATTERY_INPUTS, DELTA_CHOIR_INPUTS, type DeltaNow, type DeltaSettings } from "./delta.js";

const SETTINGS: DeltaSettings = {
  nowMemoryMs: 10_000,
  courseMemoryMs: 60_000,
  usualMemoryMs: 600_000,
  rogueFrom: 3,
  rogueFull: 6,
  reachMv: 50,
  joinMs: 60_000,
  washMs: 600_000,
  currentWashes: 4,
  captureChance: 0,
};

const SECOND = 1_000;
const MINUTE = 60 * SECOND;

/**
 * Runs a delta over `levels` (mV per battery) once a second for `minutes`,
 * each battery wandering by its own small noise plus `extra(t, battery)`.
 * Returns every second's state.
 */
function flow(
  levels: number[],
  minutes: number,
  extra: (t: number, battery: number) => number = () => 0,
  settings: DeltaSettings = SETTINGS,
  noiseMv = 0.5,
): DeltaNow[] {
  const delta = new Delta(settings, 1);
  const random = rng(7);
  const counted = levels.map(() => true);
  const states: DeltaNow[] = [];
  for (let t = 0; t <= minutes * MINUTE; t += SECOND) {
    const mv = levels.map((level, battery) => level + noiseMv * gaussian(random) + extra(t, battery));
    states.push(delta.update(t, mv, counted));
  }
  return states;
}

const last = (states: DeltaNow[]): DeltaNow => states[states.length - 1] as DeltaNow;
const at = (states: DeltaNow[], t: number): DeltaNow => states[Math.round(t / SECOND)] as DeltaNow;
/** Battery 0 strays from the river from `fromMin` on, by `mvPerMinute`. */
const strays = (fromMin: number, mvPerMinute: number, battery = 0) => (t: number, which: number) =>
  which === battery && t > fromMin * MINUTE ? ((t - fromMin * MINUTE) / MINUTE) * mvPerMinute : 0;

describe("the river: batteries moving together", () => {
  it("has no leader and no delta, however strongly it flows", () => {
    const together = (t: number) => (t / MINUTE) * 3; // every battery rising 3 mV a minute
    const states = flow([280, 282, 285, 288], 30, together);
    for (const state of states.slice(15 * 60)) {
      expect(Math.max(...state.rogue)).toBeLessThan(0.5);
      expect(Math.max(...state.pull)).toBeLessThan(0.1);
    }
  });

  it("does not let a battery's ordinary wandering lead, even a restless one", () => {
    const restless = (_t: number, battery: number) => (battery === 0 ? 4 * gaussian(rng(_t)) : 0);
    const states = flow([856, 280, 285, 288], 40, restless);
    const leading = states.slice(15 * 60).filter((state) => (state.rogue[0] ?? 0) > 0).length;
    expect(leading / states.slice(15 * 60).length).toBeLessThan(0.02);
  });
});

describe("a leader", () => {
  it("is a battery straying far from the river, beyond its own usual", () => {
    const states = flow([280, 282, 285, 288], 25, strays(15, 3));
    expect(at(states, 14 * MINUTE).rogue[0]).toBe(0);
    expect(last(states).rogue[0]).toBeGreaterThan(0.5);
    expect(Math.max(...last(states).rogue.slice(1))).toBe(0);
  });

  it("does not lead before its usual has been heard, nor is any current heard", () => {
    const current = DELTA_CHOIR_INPUTS.findIndex(({ name }) => name === "current");
    const states = flow([280, 282, 285, 288], 8, (t, battery) => strays(1, 5)(t, battery) + (t / MINUTE) * 3);
    for (const state of states) {
      expect(state.rogue[0]).toBe(0);
      expect(state.group[current]).toBe(0);
    }
  });

  it("does not count a gap in the signal (the clock jumping ahead) as time heard", () => {
    const delta = new Delta(SETTINGS, 1);
    const random = rng(3);
    const levels = [280, 282, 285, 288];
    let now: DeltaNow | undefined;
    const step = (t: number, extra: (battery: number) => number) => {
      now = delta.update(t, levels.map((level, battery) => level + 0.5 * gaussian(random) + extra(battery)), levels.map(() => true));
    };
    for (let t = 0; t <= MINUTE; t += SECOND) step(t, () => 0);
    const jump = 3 * 60 * MINUTE;
    for (let t = jump; t <= jump + 3 * MINUTE; t += SECOND) step(t, (battery) => (battery === 0 ? ((t - jump) / MINUTE) * 3 : 0));
    expect(now?.rogue[0]).toBe(0);
  });

  it("is heard by the others as the strongest leader, and by the choir as the lead", () => {
    const now = last(flow([280, 282, 285, 288], 25, strays(15, 3)));
    const leaderRogue = DELTA_BATTERY_INPUTS.findIndex(({ name }) => name === "leader rogue");
    const lead = DELTA_CHOIR_INPUTS.findIndex(({ name }) => name === "lead strength");
    expect(now.battery[1]?.[leaderRogue]).toBeCloseTo(now.rogue[0] ?? 0);
    expect(now.group[lead]).toBeCloseTo(now.rogue[0] ?? 0);
  });
});

describe("a delta forming", () => {
  // Battery 0 leads, rising through battery 1 (10 mV above it); battery 3 is far away.
  it("pulls in a battery close in voltage, until it joins", () => {
    const states = flow([280, 290, 300, 600], 27, strays(15, 3));
    expect(at(states, 16 * MINUTE).pull[1]).toBeLessThan(0.5);
    const joined = states.find((state) => state.pull[1] === 1);
    expect(joined?.leaderOf[1]).toBe(0);
  });

  it("does not pull a battery far away in voltage", () => {
    const states = flow([280, 290, 300, 600], 27, strays(15, 3));
    expect(last(states).pull[3]).toBe(0);
  });

  it("is joined sooner when the leader strays harder", () => {
    const joinedAt = (states: DeltaNow[]) => states.findIndex((state) => state.pull[1] === 1);
    const gentle = joinedAt(flow([280, 290, 300, 600], 40, strays(15, 0.6)));
    const strong = joinedAt(flow([280, 290, 300, 600], 40, strays(15, 3)));
    expect(strong).toBeGreaterThan(0);
    expect(gentle === -1 || strong < gentle).toBe(true);
  });

  it("can capture a battery the leader passes in voltage", () => {
    // Battery 2 sits 20 mV above the leader, which climbs through it.
    const captures = { ...SETTINGS, captureChance: 1, joinMs: 1e12 };
    const states = flow([280, 290, 300, 600], 22, strays(15, 4), captures);
    expect(last(states).pull[2]).toBeGreaterThan(0.5);
    expect(last(states).leaderOf[2]).toBe(0);
    const never = flow([280, 290, 300, 600], 22, strays(15, 4), { ...captures, captureChance: 0 });
    expect(last(never).pull[2]).toBe(0);
  });
});

describe("a delta washing away", () => {
  // Battery 0 strays 30 mV over 10 minutes, then settles there, moving with the river again.
  const excursion = (t: number, battery: number) =>
    battery === 0 ? (30 * Math.min(10 * MINUTE, Math.max(0, t - 15 * MINUTE))) / (10 * MINUTE) : 0;

  it("dissolves once the leader settles back into the river", () => {
    const states = flow([280, 284, 300, 600], 45, excursion);
    expect(Math.max(...states.slice(20 * 60, 26 * 60).map((state) => state.pull[1] ?? 0))).toBeGreaterThan(0);
    expect(last(states).rogue[0]).toBe(0);
    expect(last(states).pull[1]).toBe(0);
  });

  it("washes away faster in a strong current", () => {
    const delta = (current: boolean) => {
      const river = (t: number, battery: number) =>
        excursion(t, battery) + (current && t > 25 * MINUTE ? ((t - 25 * MINUTE) / MINUTE) * 2 : 0);
      return flow([280, 284, 300, 600], 45, river);
    };
    const goneAt = (states: DeltaNow[]) => states.findIndex((state, s) => s > 25 * 60 && state.pull[1] === 0);
    const calm = delta(false);
    const strong = delta(true);
    expect(at(strong, 30 * MINUTE).group[DELTA_CHOIR_INPUTS.findIndex(({ name }) => name === "current")]).toBeGreaterThan(0);
    expect(goneAt(strong)).toBeLessThanOrEqual(goneAt(calm));
  });
});

describe("two leaders", () => {
  it("pulling opposite ways are heard by the choir as leaders apart", () => {
    const apart = DELTA_CHOIR_INPUTS.findIndex(({ name }) => name === "leaders apart");
    const opposite = (t: number, battery: number) => strays(15, 3, 0)(t, battery) - strays(15, 3, 3)(t, battery);
    expect(last(flow([280, 284, 300, 310], 25, opposite)).group[apart]).toBeGreaterThan(0.3);
    expect(last(flow([280, 284, 300, 310], 25, strays(15, 3))).group[apart]).toBe(0);
  });
});

describe("batteries left out", () => {
  it("neither lead nor are pulled", () => {
    const delta = new Delta(SETTINGS, 1);
    let now: DeltaNow | undefined;
    for (let t = 0; t <= 25 * MINUTE; t += SECOND) {
      const mv = [280 + strays(15, 3)(t, 0), 284, 300];
      now = delta.update(t, mv, [false, true, true]);
    }
    expect(now?.rogue[0]).toBe(0);
    expect(now?.pull).toEqual([0, 0, 0]);
  });

  it("do not lead when they come back: a stand-in's jump is not a stray", () => {
    const delta = new Delta(SETTINGS, 1);
    const random = rng(5);
    let highest = 0;
    for (let t = 0; t <= 19 * MINUTE; t += SECOND) {
      // Battery 0 stops sending for two minutes and reads a stand-in 200 mV away, then comes back.
      const away = t > 15 * MINUTE && t < 17 * MINUTE;
      const mv = [away ? 480 : 280, 284, 300, 310].map((level) => level + 0.5 * gaussian(random));
      const now = delta.update(t, mv, [!away, true, true, true]);
      // Its stand-in's jump would be heard as it comes back.
      if (t >= 17 * MINUTE && t < 19 * MINUTE) highest = Math.max(highest, now.rogue[0] ?? 0);
    }
    expect(highest).toBe(0);
  });
});
