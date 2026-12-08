// SpikeConfirmer: pairs spikes from two sources on one channel (the board's own
// detection and ours). Both within `confirmWithinMs` give one event with full
// confidence at once; one alone gives a less confident event when the window
// has passed.
// No timers or I/O.
type Source = "board" | "ours";

export class SpikeConfirmer {
  private pending: { source: Source; atMs: number } | undefined;

  /**
   * @param confirmWithinMs how close together the two sources must see a spike to agree
   * @param unconfirmedConfidence the confidence (0-1) in a spike only one source saw
   */
  constructor(
    private readonly confirmWithinMs: number,
    private readonly unconfirmedConfidence: number,
  ) {}

  /** Adds what each source saw at this time; returns an event's confidence when one is decided, else undefined. */
  add(timeMs: number, board: boolean, ours: boolean): number | undefined {
    let expired: number | undefined;
    if (this.pending !== undefined && timeMs - this.pending.atMs > this.confirmWithinMs) {
      this.pending = undefined;
      expired = this.unconfirmedConfidence;
    }
    if (board && ours) {
      this.pending = undefined;
      return 1; // an expired spike in the same reading is outweighed by the confirmed one
    }
    const seen: Source | undefined = board ? "board" : ours ? "ours" : undefined;
    if (seen === undefined) return expired;
    if (this.pending === undefined) {
      this.pending = { source: seen, atMs: timeMs };
      return expired;
    }
    if (this.pending.source !== seen) {
      this.pending = undefined;
      return 1;
    }
    return expired; // the same source again: the same spike
  }
}
