// EventTracker: detects large events in a stream of values (a slow rise to a
// peak, a fall to a trough below baseline, then recovery; for moss, the large
// depolarisation) and reports the height above a baseline that pauses during
// an event, and how far through one we are, 0 -> 1 (0 when none). No timers or I/O.
import { clampBetween0And1 } from "../helpers.js";
import type { LargeEventSettings } from "../types.js";
import { RunningAverage } from "./running-average.js";

type EventStage =
  | { stage: "idle" }
  | { stage: "rising"; detectedAtMs: number; peakMv: number; peakAtMs: number }
  | { stage: "falling"; peakAtMs: number; troughMv: number; troughAtMs: number }
  | { stage: "recovering"; troughAtMs: number };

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

  constructor(private readonly settings: LargeEventSettings) {
    const { riseMs, fallMs, refractoryMs, onsetMv, peakMv } = settings;
    this.baseline = new RunningAverage(settings.baselineMemoryMs);

    // An event is only noticed once it has risen past onsetMv, some time
    // after it really began. Assuming a smooth S-shaped rise (as in the moss
    // recordings), this is how long that takes.
    const onsetToDetectionMs = (riseMs * Math.acos(1 - 2 * clampBetween0And1(onsetMv / peakMv))) / Math.PI;
    this.detectionToPeakMs = riseMs - onsetToDetectionMs;

    // The channel average sees the event reach each electrode at a different
    // time, which stretches its fall well beyond the nominal length (hours,
    // with several channels). So a fall is only abandoned once it has taken
    // as long as a whole event.
    this.fallGiveUpMs = riseMs + fallMs + refractoryMs;

    // Phase spans only the part of the event we can see: detection to the end
    // of recovery. These are the phases at which the peak and trough should fall.
    const visibleDurationMs = this.detectionToPeakMs + fallMs + refractoryMs;
    this.phaseAtPeak = this.detectionToPeakMs / visibleDurationMs;
    this.phaseAtTrough = this.phaseAtPeak + fallMs / visibleDurationMs;
  }

  /** Adds the current value; returns its height above baseline and the event phase. */
  add(timeMs: number, elapsedMs: number, valueMv: number): { levelMv: number; phase: number } {
    // The baseline stops learning during an event, otherwise it would chase
    // the event itself.
    if (this.current.stage === "idle") this.baseline.add(elapsedMs, valueMv);
    let levelMv = valueMv - this.baseline.value;

    if (this.hasOverrun(this.current, timeMs)) {
      // A rise that never peaks is a lasting step up, e.g. an electrode
      // shifting. Accept the new level as the baseline; otherwise the same
      // offset would be detected as a new event straight away, forever. A
      // fall is left alone: adopting a low point as baseline would make the
      // later recovery look like a new event.
      if (this.current.stage === "rising") {
        this.baseline.reset(valueMv);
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
    const { onsetMv, turningPointMv, refractoryMs } = this.settings;
    switch (current.stage) {
      case "idle":
        return levelMv > onsetMv
          ? { stage: "rising", detectedAtMs: timeMs, peakMv: levelMv, peakAtMs: timeMs }
          : current;

      case "rising":
        if (levelMv > current.peakMv) return { ...current, peakMv: levelMv, peakAtMs: timeMs };
        if (levelMv < current.peakMv - turningPointMv) {
          return { stage: "falling", peakAtMs: current.peakAtMs, troughMv: levelMv, troughAtMs: timeMs };
        }
        return current;

      case "falling":
        if (levelMv < current.troughMv) return { ...current, troughMv: levelMv, troughAtMs: timeMs };
        if (levelMv > current.troughMv + turningPointMv) {
          return { stage: "recovering", troughAtMs: current.troughAtMs };
        }
        return current;

      case "recovering":
        return timeMs - current.troughAtMs >= refractoryMs ? { stage: "idle" } : current;
    }
  }

  private hasOverrun(current: EventStage, timeMs: number): boolean {
    switch (current.stage) {
      case "rising":
        return timeMs - current.detectedAtMs > this.settings.abandonRiseAfter * this.detectionToPeakMs;
      case "falling":
        return timeMs - current.peakAtMs > this.fallGiveUpMs;
      default:
        return false;
    }
  }

  private phaseDuring(current: EventStage, timeMs: number): number {
    const { fallMs, refractoryMs } = this.settings;
    switch (current.stage) {
      case "idle":
        return 0;
      case "rising":
        return this.phaseAtPeak * fractionDone(timeMs - current.detectedAtMs, this.detectionToPeakMs);
      case "falling":
        return this.phaseAtPeak + (this.phaseAtTrough - this.phaseAtPeak) * fractionDone(timeMs - current.peakAtMs, fallMs);
      case "recovering":
        return this.phaseAtTrough + (1 - this.phaseAtTrough) * fractionDone(timeMs - current.troughAtMs, refractoryMs);
    }
  }
}
