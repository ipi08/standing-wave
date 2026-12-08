// Shared signal contracts: Frame, SignalSource, MAX_CHANNELS and time-unit
// constants (ms). Types and constants only; no runtime behaviour.
export type Frame = {
  /** Simulated time in ms. */
  t: number;
  /** One value per channel, in mV. */
  channels: number[];
  /** Live boards (and their recordings) only: each channel's latest activity, 0-1, as the board computes it (0 until known). */
  activity?: number[];
  /** Live boards (and their recordings) only: spikes the board reported on each channel since the previous Frame. */
  spikes?: number[];
  /** Live boards (and their recordings) only: channels not sending (never heard, or gone silent), whose value is filled in. */
  broken?: boolean[];
};

export interface SignalSource {
  start(): void;
  stop(): void;
  onFrame(cb: (f: Frame) => void): void;
}

/** Room for every live board's channels (5 boards: 2+2+2+2+4 = 12). */
export const MAX_CHANNELS = 16;

export const SECOND = 1_000;
export const MINUTE = 60 * SECOND;
export const HOUR = 60 * MINUTE;
export const DAY = 24 * HOUR;
