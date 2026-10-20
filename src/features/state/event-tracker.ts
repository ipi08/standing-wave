// EventTracker: detects the moss's large depolarisations on the channel
// average and reports how far through one we are, 0 → 1 (0 when none). A
// depolarisation rises slowly to about +30 mV, falls quickly to about −31 mV
// (the trough), then recovers to baseline during the refractory period. Also
// owns the baseline that `level` is measured from. No timers or I/O.
import { clampBetween0And1 } from "../helpers.js";
import type { FeatureOptions } from "../types.js";
import { RunningAverage } from "./running-average.js";

type EventStage =
  | { stage: "idle" }
  | { stage: "rising"; detectedAtMs: number; peakMv: number; peakAtMs: number }
  | { stage: "falling"; peakAtMs: number; troughMv: number; troughAtMs: number }
  | { stage: "recovering"; troughAtMs: number };

/** A rise lasting this many times longer than expected is treated as a false alarm. */
const GIVE_UP_AFTER = 3;

const fractionDone = (elapsedMs: number, durationMs: number): number =>
  Math.min(1, elapsedMs / durationMs);

export class EventTracker {
  private readonly baseline: RunningAverage;
  private current: EventStage = { stage: "idle" };
  private phase = 0;
  private readonly detectionToPeakMs: number;
  private readonly fallGiveUpMs: number;
  private readonly phaseAtPeak: number;
  private readonly phaseAtTrough: number;

  constructor(private readonly options: FeatureOptions) {
    const { eventRiseMs, eventFallMs, eventRefractoryMs, eventOnsetMv, eventPeakMv } = options;
    this.baseline = new RunningAverage(options.baselineMemoryMs);

    // An event is only noticed once it has risen past eventOnsetMv, some time
    // after it really began. Assuming the smooth S-shaped rise seen in the
    // recordings, this is how long that takes.
    const onsetToDetectionMs =
      (eventRiseMs * Math.acos(1 - 2 * clampBetween0And1(eventOnsetMv / eventPeakMv))) / Math.PI;
    this.detectionToPeakMs = eventRiseMs - onsetToDetectionMs;

    // The channel average sees the event reach each electrode at a different
    // time, which stretches its fall well beyond the nominal length (hours,
    // with several channels). So a fall is only abandoned once it has taken
    // as long as a whole event.
    this.fallGiveUpMs = eventRiseMs + eventFallMs + eventRefractoryMs;

    // Phase spans only the part of the event we can see: detection to the end
    // of recovery. These are the phases at which the peak and trough should fall.
    const visibleDurationMs = this.detectionToPeakMs + eventFallMs + eventRefractoryMs;
    this.phaseAtPeak = this.detectionToPeakMs / visibleDurationMs;
    this.phaseAtTrough = this.phaseAtPeak + eventFallMs / visibleDurationMs;
  }

  /** Adds the current channel average; returns its height above baseline and the event phase. */
  add(timeMs: number, elapsedMs: number, channelAverageMv: number): { levelMv: number; phase: number } {
    // The baseline stops learning during an event, otherwise it would chase
    // the event itself.
    if (this.current.stage === "idle") this.baseline.add(elapsedMs, channelAverageMv);
    let levelMv = channelAverageMv - this.baseline.value;

    if (this.hasOverrun(this.current, timeMs)) {
      // A rise that never peaks is a lasting step up, e.g. an electrode
      // shifting. Accept the new level as the baseline; otherwise the same
      // offset would be detected as a new event straight away, forever. A
      // fall is left alone: adopting a low point as baseline would make the
      // later recovery look like a new event.
      if (this.current.stage === "rising") {
        this.baseline.reset(channelAverageMv);
        levelMv = 0;
      }
      this.current = { stage: "idle" };
    } else {
      this.current = this.nextStage(this.current, timeMs, levelMv);
    }
    // Phase never goes backwards within an event, even if the signal wobbles.
    this.phase =
      this.current.stage === "idle" ? 0 : Math.max(this.phase, this.phaseDuring(this.current, timeMs));
    return { levelMv, phase: this.phase };
  }

  private nextStage(current: EventStage, timeMs: number, levelMv: number): EventStage {
    const { eventOnsetMv, eventTurningPointMv, eventRefractoryMs } = this.options;
    switch (current.stage) {
      case "idle":
        return levelMv > eventOnsetMv
          ? { stage: "rising", detectedAtMs: timeMs, peakMv: levelMv, peakAtMs: timeMs }
          : current;

      case "rising":
        if (levelMv > current.peakMv) return { ...current, peakMv: levelMv, peakAtMs: timeMs };
        if (levelMv < current.peakMv - eventTurningPointMv) {
          return { stage: "falling", peakAtMs: current.peakAtMs, troughMv: levelMv, troughAtMs: timeMs };
        }
        return current;

      case "falling":
        if (levelMv < current.troughMv) return { ...current, troughMv: levelMv, troughAtMs: timeMs };
        if (levelMv > current.troughMv + eventTurningPointMv) {
          return { stage: "recovering", troughAtMs: current.troughAtMs };
        }
        return current;

      case "recovering":
        return timeMs - current.troughAtMs >= eventRefractoryMs ? { stage: "idle" } : current;
    }
  }

  private hasOverrun(current: EventStage, timeMs: number): boolean {
    switch (current.stage) {
      case "rising":
        return timeMs - current.detectedAtMs > GIVE_UP_AFTER * this.detectionToPeakMs;
      case "falling":
        return timeMs - current.peakAtMs > this.fallGiveUpMs;
      default:
        return false;
    }
  }

  private phaseDuring(current: EventStage, timeMs: number): number {
    const { eventFallMs, eventRefractoryMs } = this.options;
    switch (current.stage) {
      case "idle":
        return 0;
      case "rising":
        return this.phaseAtPeak * fractionDone(timeMs - current.detectedAtMs, this.detectionToPeakMs);
      case "falling":
        return (
          this.phaseAtPeak +
          (this.phaseAtTrough - this.phaseAtPeak) * fractionDone(timeMs - current.peakAtMs, eventFallMs)
        );
      case "recovering":
        return (
          this.phaseAtTrough +
          (1 - this.phaseAtTrough) * fractionDone(timeMs - current.troughAtMs, eventRefractoryMs)
        );
    }
  }
}
