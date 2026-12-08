// The delta in the river: the batteries moving together are the river; a battery
// straying from it far beyond its own usual is a leader (rogue, 0-1). A leader
// pulls on batteries close to it in voltage and moving its way, and they join
// it over time, sooner for a stronger leader; passing a battery in voltage, it
// may capture it at once. Deltas wash away unless renewed, faster in a strong
// current. A gap in the signal is heard as a pause. Delta.update gives each
// battery's inputs (DELTA_BATTERY_INPUTS), the choir's (DELTA_CHOIR_INPUTS), and
// who follows whom, for the composer.
// Pure and seeded: time is handed in; no config, OSC, engine or I/O.
import { clampBetween0And1, smoothingWeight, type NamedInput } from "./measurements/index.js";
import { hash, rng } from "./signal/random.js";

export type DeltaSettings = {
  /** A battery's voltage now, averaged over this long, so a single jump does not lead. */
  nowMemoryMs: number;
  /** A battery's course: its voltage averaged over this long. Straying is moving away from it, beyond the river. */
  courseMemoryMs: number;
  /** How far a battery usually strays, learnt over this long while it is not leading; nobody leads before this much has been heard. */
  usualMemoryMs: number;
  /** A battery leads once it strays this many times its usual, and fully (rogue 1) at rogueFull times. */
  rogueFrom: number;
  rogueFull: number;
  /** Batteries this many mV apart or more are out of each other's reach. */
  reachMv: number;
  /** A full-strength leader pulls a battery beside it and moving its way all the way in about this long. */
  joinMs: number;
  /** A delta left alone washes away in about this long. */
  washMs: number;
  /** How many times faster deltas wash away in the strongest current. */
  currentWashes: number;
  /** The chance a full-strength leader captures a battery it passes in voltage. */
  captureChance: number;
};

/** Each battery's delta inputs: how rogue it is, how rogue the strongest leader among the others is, how strongly it is pulled. */
export const DELTA_BATTERY_INPUTS = [
  { name: "rogue", neutral: 0 },
  { name: "leader rogue", neutral: 0 },
  { name: "pull", neutral: 0 },
] as const satisfies readonly NamedInput[];

/** The choir's delta inputs: the strongest leader, two leaders straying opposite ways, how strongly the river flows, how much delta there is. */
export const DELTA_CHOIR_INPUTS = [
  { name: "lead strength", neutral: 0 },
  { name: "leaders apart", neutral: 0 },
  { name: "current", neutral: 0 },
  { name: "delta", neutral: 0 },
] as const satisfies readonly NamedInput[];

export type DeltaNow = {
  /** Per battery, 0-1. */
  rogue: number[];
  /** Per battery, 0-1: how strongly it is pulled towards leaderOf (1: joined). */
  pull: number[];
  /** Per battery: the battery (index) pulling it, if any. */
  leaderOf: (number | undefined)[];
  /** Per battery, in DELTA_BATTERY_INPUTS order. */
  battery: number[][];
  /** In DELTA_CHOIR_INPUTS order. */
  group: number[];
};

type Strand = { now: number; course: number; usualSquared: number; pull: number; leader: number | undefined };

const median = (values: readonly number[]): number => {
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1 ? (sorted[middle] ?? 0) : ((sorted[middle - 1] ?? 0) + (sorted[middle] ?? 0)) / 2;
};

/** Below this a usual stray counts as none, so a perfectly still battery does not divide by zero. */
const SMALLEST_USUAL_MV = 1e-6;

export class Delta {
  private strands: Strand[] | undefined;
  private previousMs: number | undefined;
  /** Signal time actually heard: a gap (the clock jumping ahead) counts as a pause. */
  private heardMs = 0;
  private readonly random: () => number;

  constructor(
    private readonly settings: DeltaSettings,
    seed: number,
  ) {
    this.random = rng(hash(seed, 13));
  }

  /** Moves the delta on to `timeMs` with each battery's voltage; batteries not `counted` (not sending) neither lead nor are pulled, and keep their place until they count again. */
  update(timeMs: number, mv: readonly number[], counted: readonly boolean[]): DeltaNow {
    const { nowMemoryMs, courseMemoryMs, usualMemoryMs, rogueFrom, rogueFull, reachMv, joinMs, washMs, currentWashes, captureChance } =
      this.settings;
    this.strands ??= mv.map((value) => ({ now: value, course: value, usualSquared: 0, pull: 0, leader: undefined }));
    const strands = this.strands;
    // Anything longer than nowMemoryMs between readings is a gap, heard as a pause.
    const elapsedMs = this.previousMs === undefined ? 0 : Math.min(nowMemoryMs, Math.max(0, timeMs - this.previousMs));
    this.previousMs = timeMs;
    this.heardMs += elapsedMs;
    const settled = this.heardMs >= usualMemoryMs;
    const isCounted = (battery: number): boolean => counted[battery] ?? false;

    const before = strands.map(({ now }) => now);
    strands.forEach((strand, battery) => {
      // A battery not counted keeps its place, so its stand-in's value is never heard as a stray when it comes back.
      if (!isCounted(battery)) return;
      const value = mv[battery] ?? strand.now;
      strand.now += smoothingWeight(elapsedMs, nowMemoryMs) * (value - strand.now);
      strand.course += smoothingWeight(elapsedMs, courseMemoryMs) * (value - strand.course);
    });
    // Each battery's movement away from its course; the river is how the counted batteries move together.
    const moving = strands.map(({ now, course }) => now - course);
    const countedMoving = moving.filter((_, battery) => isCounted(battery));
    const river = countedMoving.length === 0 ? 0 : median(countedMoving);
    const stray = moving.map((value) => value - river);
    const usual = strands.map(({ usualSquared }) => Math.max(SMALLEST_USUAL_MV, Math.sqrt(usualSquared)));
    const rogue = stray.map((value, battery) =>
      settled && isCounted(battery)
        ? clampBetween0And1((Math.abs(value) / (usual[battery] ?? 1) - rogueFrom) / (rogueFull - rogueFrom))
        : 0,
    );
    // The usual is learnt only while not leading, so a long solo does not become ordinary.
    strands.forEach((strand, battery) => {
      if (rogue[battery] === 0 && isCounted(battery))
        strand.usualSquared += smoothingWeight(elapsedMs, usualMemoryMs) * ((stray[battery] ?? 0) ** 2 - strand.usualSquared);
    });
    const counts = strands.map((_, battery) => battery).filter(isCounted);
    const averageUsual = counts.length === 0 ? 1 : counts.reduce((sum, battery) => sum + (usual[battery] ?? 0), 0) / counts.length;
    const current = settled ? clampBetween0And1(Math.abs(river) / (rogueFrom * averageUsual)) : 0;

    /** How strongly leader i pulls battery j: the leader's lead over it, how close they are, and how alike they move. */
    const pullOf = (i: number, j: number): number => {
      const lead = (rogue[i] ?? 0) - (rogue[j] ?? 0);
      if (lead <= 0) return 0;
      const closeness = clampBetween0And1(1 - Math.abs((strands[i]?.now ?? 0) - (strands[j]?.now ?? 0)) / reachMv);
      const withLeader = Math.sign(stray[i] ?? 0) * ((stray[j] ?? 0) / (usual[j] ?? 1));
      const alike = clampBetween0And1(0.5 + (0.5 * withLeader) / rogueFrom);
      return lead * closeness * alike;
    };
    const wash = ((1 + (currentWashes - 1) * current) * elapsedMs) / washMs;
    strands.forEach((strand, j) => {
      if (!isCounted(j)) {
        strand.pull = 0;
        strand.leader = undefined;
        return;
      }
      // A leader passing it in voltage may capture it at once.
      for (const i of counts) {
        if (i === j || (rogue[i] ?? 0) <= (rogue[j] ?? 0)) continue;
        const passed = Math.sign((before[i] ?? 0) - (before[j] ?? 0)) * Math.sign((strands[i]?.now ?? 0) - strand.now) < 0;
        if (passed && this.random() < captureChance * (rogue[i] ?? 0)) {
          strand.leader = i;
          strand.pull = 1;
        }
      }
      // A delta holds to its leader; a battery pulled by nobody turns to whoever pulls it hardest.
      if (strand.leader === undefined || strand.pull === 0) {
        const strongest = counts.filter((i) => i !== j).sort((a, b) => pullOf(b, j) - pullOf(a, j))[0];
        strand.leader = strongest !== undefined && pullOf(strongest, j) > 0 ? strongest : undefined;
      }
      const growth = strand.leader === undefined ? 0 : (pullOf(strand.leader, j) * elapsedMs) / joinMs;
      strand.pull = clampBetween0And1(strand.pull + growth - wash);
      if (strand.pull === 0) strand.leader = undefined;
    });

    const pull = strands.map(({ pull: value }) => value);
    const leaders = counts.filter((battery) => (rogue[battery] ?? 0) > 0).sort((a, b) => (rogue[b] ?? 0) - (rogue[a] ?? 0));
    const strongest = leaders[0];
    const opposite = leaders.find((battery) => strongest !== undefined && Math.sign(stray[battery] ?? 0) !== Math.sign(stray[strongest] ?? 0));
    return {
      rogue,
      pull,
      leaderOf: strands.map(({ leader }) => leader),
      battery: strands.map((_, battery) => [
        rogue[battery] ?? 0,
        Math.max(0, ...rogue.filter((_, other) => other !== battery)),
        pull[battery] ?? 0,
      ]),
      group: [
        strongest === undefined ? 0 : (rogue[strongest] ?? 0),
        opposite === undefined ? 0 : (rogue[opposite] ?? 0),
        current,
        counts.length === 0 ? 0 : counts.reduce((sum, battery) => sum + (pull[battery] ?? 0), 0) / counts.length,
      ],
    };
  }
}
