// Requirement tests for the models and the delta as an optional layer: the
// battery and choir models hear only their own inputs, whether the delta is
// on or off, so their lessons fit either way; the delta's own two models
// suggest outputs, blended in as strongly as the delta is active: while it is
// quiet the outputs are exactly the main models', at full strength they are
// the delta's suggestion. Without the delta setting, or without its lessons,
// the main models play alone.
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { DELTA_BATTERY_INPUTS, DELTA_CHOIR_INPUTS, type DeltaSettings } from "./delta.js";
import { PLAYED_INPUTS } from "./played-notes.js";
import { BATTERY_OUTPUTS, createRapidLibModels, type RapidLibModelSettings } from "./rapidlib-models.js";
import { SECOND } from "./signal/index.js";

const DELTA: DeltaSettings = {
  nowMemoryMs: 2 * SECOND,
  courseMemoryMs: 4 * SECOND,
  usualMemoryMs: 10 * SECOND,
  rogueFrom: 4,
  rogueFull: 8,
  reachMv: 30,
  joinMs: 5 * SECOND,
  washMs: 20 * SECOND,
  currentWashes: 4,
  captureChance: 0.3,
};
const WITHOUT_DELTA: RapidLibModelSettings = {
  channelMeasurements: [{ name: "stirred up now", type: "spread", everyMs: 0, memoryMs: 2 * SECOND }],
  choirMeasurements: [],
  spikes: { thresholdMemoryMs: 2 * SECOND, deviations: 2.5, fullStrengthDeviations: 4, confirmWithinMs: SECOND, unconfirmedConfidence: 0.5, fadeMs: 2 * SECOND },
  outputCount: 2,
  brokenBatteries: "fillIn",
  composition: { health: { dyingBelowMv: 200, denseFromMv: 800, drownedAboveMv: 1_000 } },
  notes: { lowestNote: 36, highestNote: 96, history: { sinceLastNoteFullMs: 8_000, notesLatelyMs: 30_000, notesLatelyFull: 16 } },
};
const WITH_DELTA: RapidLibModelSettings = { ...WITHOUT_DELTA, delta: DELTA };

let directory: string | undefined;
afterEach(() => {
  if (directory !== undefined) rmSync(directory, { recursive: true, force: true });
  directory = undefined;
});
const file = (name: string) => join((directory ??= mkdtempSync(join(tmpdir(), "standing-wave-machine-models-"))), name);

const ramp = (length: number, at: number) => Array.from({ length }, (_, i) => ((i + 1) * at) % 1);
/** Teaches the main models a little: a quiet moment and a busy one. */
function teachMain(models: ReturnType<typeof createRapidLibModels>) {
  const battery = models.batteryInputs.length;
  const choir = models.choirInputs.length;
  models.battery.addLesson(new Array(battery).fill(0.1), BATTERY_OUTPUTS.map(() => 0.2));
  models.battery.addLesson(new Array(battery).fill(0.9), BATTERY_OUTPUTS.map(() => 0.8));
  models.choir.addLesson(new Array(choir).fill(0.1), [0.2, 0.3]);
  models.choir.addLesson(new Array(choir).fill(0.9), [0.8, 0.7]);
  models.battery.train();
  models.choir.train();
}
/** Teaches the delta's models: quiet gives a middle sound, a full solo a loud one. */
function teachDelta(models: ReturnType<typeof createRapidLibModels>) {
  const delta = models.delta;
  if (delta === undefined) throw new Error("no delta");
  delta.battery.addLesson([0, 0, 0], BATTERY_OUTPUTS.map(() => 0.5));
  delta.battery.addLesson([1, 0, 0], BATTERY_OUTPUTS.map(() => 1));
  delta.choir.addLesson([0, 0, 0, 0], [0.5, 0.5]);
  delta.choir.addLesson([1, 0, 0, 0], [1, 0]);
  delta.battery.train();
  delta.choir.train();
}

describe("the main models", () => {
  it("hear the same inputs whether the delta is on or off", () => {
    const on = createRapidLibModels(WITH_DELTA);
    const off = createRapidLibModels(WITHOUT_DELTA);
    expect(on.batteryInputs.map(({ name }) => name)).toEqual(off.batteryInputs.map(({ name }) => name));
    expect(on.choirInputs.map(({ name }) => name)).toEqual(off.choirInputs.map(({ name }) => name));
    for (const { name } of [...DELTA_BATTERY_INPUTS, ...DELTA_CHOIR_INPUTS]) {
      expect(on.batteryInputs.map((input) => input.name)).not.toContain(name);
      expect(on.choirInputs.map((input) => input.name)).not.toContain(name);
    }
  });

  it("keep their lessons when the delta is switched on or off", () => {
    const off = createRapidLibModels(WITHOUT_DELTA);
    teachMain(off);
    off.battery.saveLessons(file("battery.json"));
    off.choir.saveLessons(file("choir.json"));
    const on = createRapidLibModels(WITH_DELTA);
    expect(on.battery.fits(file("battery.json"))).toBeUndefined();
    expect(on.choir.fits(file("choir.json"))).toBeUndefined();
  });
});

describe("the delta, blended in as strongly as it is active", () => {
  const trained = () => {
    const models = createRapidLibModels(WITH_DELTA);
    teachMain(models);
    teachDelta(models);
    return models;
  };
  const batteryInputs = (models: ReturnType<typeof createRapidLibModels>) => ramp(models.batteryInputs.length, 0.37);
  const choirInputs = (models: ReturnType<typeof createRapidLibModels>) => ramp(models.choirInputs.length, 0.29);

  it("changes nothing while it is quiet: the outputs are exactly the main models'", () => {
    const models = trained();
    expect(models.runBattery(batteryInputs(models), [0, 0, 0])).toEqual(models.battery.run(batteryInputs(models)));
    expect(models.runChoir(choirInputs(models), [0, 0, 0, 0])).toEqual(models.choir.run(choirInputs(models)));
  });

  it("gives the delta's suggestion at full strength, and goes part way at part strength", () => {
    const models = trained();
    const main = models.battery.run(batteryInputs(models));
    const full = models.delta?.battery.run([1, 0, 0]) ?? [];
    models.runBattery(batteryInputs(models), [1, 0, 0]).forEach((value, i) => expect(value).toBeCloseTo(full[i] ?? NaN, 6));
    const half = models.delta?.battery.run([0.5, 0, 0]) ?? [];
    models.runBattery(batteryInputs(models), [0.5, 0, 0]).forEach((value, i) =>
      expect(value).toBeCloseTo((main[i] ?? 0) + 0.5 * ((half[i] ?? 0) - (main[i] ?? 0)), 6),
    );
    const choirFull = models.delta?.choir.run([1, 0, 0, 0]) ?? [];
    models.runChoir(choirInputs(models), [1, 0, 0, 0]).forEach((value, i) => expect(value).toBeCloseTo(choirFull[i] ?? NaN, 6));
  });

  it("is left out without its lessons: the main models play alone", () => {
    const models = createRapidLibModels(WITH_DELTA);
    teachMain(models);
    expect(models.runBattery(batteryInputs(models), [1, 1, 1])).toEqual(models.battery.run(batteryInputs(models)));
  });
});

describe("without the delta setting", () => {
  it("nothing of the delta runs: no models, nothing measured, the main models alone", () => {
    const models = createRapidLibModels(WITHOUT_DELTA);
    teachMain(models);
    expect(models.delta).toBeUndefined();
    const snapshot = models.createMeasurer().measure({ t: 0, channels: [550, 560] });
    expect(snapshot.delta).toBeUndefined();
    expect(snapshot.perChannel[0]).toHaveLength(models.batteryInputs.length - PLAYED_INPUTS.length);
    const inputs = ramp(models.batteryInputs.length, 0.37);
    expect(models.runBattery(inputs, undefined)).toEqual(models.battery.run(inputs));
  });
});
