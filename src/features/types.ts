// Feature names, vector and option types, and default options for the feature
// extractor. Units are in the names: `Ms` = simulated milliseconds, `Mv` =
// millivolts. Types and constants only; no runtime behaviour.
import { N_FEATURES } from "../constants.js";
import { HOUR, MINUTE } from "../signal/index.js";

// Each feature also looks at the moss over a timescale (see "Timescales" in
// CLAUDE.md): spikeRate ~10 min, activity ~5 min, slope 5 vs 20 min, level
// against a 24 h baseline, travel over 6 h, eventPhase over a ~10 h event.
export const FEATURE_NAMES = [
  "level",
  "slope",
  "activity",
  "spikeRate",
  "travel",
  "eventPhase",
] as const;

if (FEATURE_NAMES.length !== N_FEATURES) {
  throw new Error(
    `FEATURE_NAMES has ${FEATURE_NAMES.length} entries but N_FEATURES is ${N_FEATURES}`,
  );
}

export type FeatureName = (typeof FEATURE_NAMES)[number];

/** The six features, each 0–1, in FEATURE_NAMES order. */
export type FeatureVector = [
  level: number,
  slope: number,
  activity: number,
  spikeRate: number,
  travel: number,
  eventPhase: number,
];

/** The same six features before scaling to 0–1, in physical units. */
export type RawFeatures = {
  /** mV above the baseline (the baseline stops moving during a large depolarisation). */
  level: number;
  /** mV per hour. */
  slope: number;
  /** mV: how much each channel is fluctuating, averaged across channels. */
  activity: number;
  /** Spikes per minute, averaged across channels. */
  spikeRate: number;
  /** -1..1: how far signals lag from one channel to the next, as a fraction of the longest lag searched; positive = moving towards higher channel numbers. */
  travel: number;
  /** 0..1 through a large depolarisation, 0 when none. */
  eventPhase: number;
};

/** Features that are scaled against a rolling window (eventPhase is already 0–1). */
export type ScaledFeatureName = Exclude<FeatureName, "eventPhase">;

export type FeatureFloors = Record<ScaledFeatureName, number>;

export type FeatureOptions = {
  /** How long the baseline that `level` is measured from remembers. */
  baselineMemoryMs: number;
  /** Slope compares a short-memory and a long-memory average of the signal. */
  slopeShortMemoryMs: number;
  slopeLongMemoryMs: number;
  /** How far back `activity` looks when measuring fluctuation. */
  activityMemoryMs: number;
  /** How far back the "normal" level and fluctuation that define a spike are measured. */
  spikeThresholdMemoryMs: number;
  /** Window over which spikes are counted. */
  spikeWindowMs: number;
  /** Channels are averaged into buckets of this length before comparing them. */
  travelBucketMs: number;
  /** How much bucketed history is compared. */
  travelWindowMs: number;
  /** Longest delay between neighbouring channels that is searched for. */
  travelMaxLagMs: number;
  /** -1..1: below this similarity, a pair of channels counts as "no travel". */
  travelMinSimilarity: number;
  /** Height above baseline at which a large depolarisation is detected. */
  eventOnsetMv: number;
  /** How far the signal must move back from a peak or trough to count as turning. */
  eventTurningPointMv: number;
  /** Nominal event shape, from the recordings. */
  eventPeakMv: number;
  eventRiseMs: number;
  eventFallMs: number;
  eventRefractoryMs: number;
  /** Each feature is scaled to 0–1 against its smallest and largest value over this window. */
  normalisationWindowMs: number;
  /** Smallest range (in raw units) a feature is stretched over, so near-silence stays near neutral. */
  floors: FeatureFloors;
};

// Floors, onset/turning thresholds and windows are first guesses, to be tuned
// on real recordings.
export const DEFAULT_FEATURE_OPTIONS: FeatureOptions = {
  baselineMemoryMs: 24 * HOUR,
  slopeShortMemoryMs: 5 * MINUTE,
  slopeLongMemoryMs: 20 * MINUTE,
  activityMemoryMs: 5 * MINUTE,
  spikeThresholdMemoryMs: 30 * MINUTE,
  spikeWindowMs: 10 * MINUTE,
  travelBucketMs: MINUTE,
  travelWindowMs: 6 * HOUR,
  travelMaxLagMs: 90 * MINUTE,
  travelMinSimilarity: 0.5,
  eventOnsetMv: 10,
  eventTurningPointMv: 5,
  eventPeakMv: 30,
  eventRiseMs: 6.2 * HOUR,
  eventFallMs: 1.3 * HOUR,
  eventRefractoryMs: 2.8 * HOUR,
  normalisationWindowMs: 12 * HOUR,
  floors: {
    level: 0.5,
    slope: 0.1,
    activity: 0.02,
    spikeRate: 0.5,
    travel: 0.1,
  },
};

export type FeatureOptionsInput = Partial<Omit<FeatureOptions, "floors">> & {
  floors?: Partial<FeatureFloors>;
};
