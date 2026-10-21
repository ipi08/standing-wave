// CSV format `t_ms,ch1..chN` (mV): parseCsv() and CsvReplay (a SignalSource
// that plays rows back at `speed`, optionally looping), plus csvHeader() and
// formatCsvRow() for writing the same format. Fails loudly on malformed input;
// never guesses missing values.
import { readFileSync } from "node:fs";
import { MAX_CHANNELS, SECOND, type Frame, type SignalSource } from "./types.js";

export function csvHeader(channelCount: number): string {
  return ["t_ms", ...Array.from({ length: channelCount }, (_, i) => `ch${i + 1}`)].join(",");
}

/** One row, mV to 6 decimal places (a nanovolt), no trailing newline. */
export function formatCsvRow(frame: Frame): string {
  return [String(Math.round(frame.t)), ...frame.channels.map((mv) => mv.toFixed(6))].join(",");
}

function parseNumber(cell: string, line: number, col: number): number {
  const v = cell.trim() === "" ? NaN : Number(cell);
  if (!Number.isFinite(v)) throw new Error(`CSV line ${line}, column ${col}: not a number: "${cell}"`);
  return v;
}

function checkHeader(cells: string[], line: number): void {
  const expected = ["t_ms", ...cells.slice(1).map((_, i) => `ch${i + 1}`)];
  const actual = cells.map((c) => c.trim());
  if (actual.join(",") !== expected.join(",")) {
    throw new Error(`CSV line ${line}: header must be "${expected.join(",")}", got "${actual.join(",")}"`);
  }
}

/** Parse `t_ms,ch1..chN` (mV). The header row is optional; `#` lines are comments. */
export function parseCsv(text: string): Frame[] {
  const frames: Frame[] = [];
  let width: number | undefined;
  const lines = text.split(/\r?\n/);

  for (const [i, raw] of lines.entries()) {
    const line = i + 1;
    if (raw.trim() === "" || raw.trimStart().startsWith("#")) continue;
    const cells = raw.split(",");

    if (width === undefined) {
      width = cells.length;
      if (width < 2 || width - 1 > MAX_CHANNELS) {
        throw new Error(`CSV line ${line}: need 1–${MAX_CHANNELS} channel columns, got ${width - 1}`);
      }
      if (!Number.isFinite(Number(cells[0]?.trim() || NaN))) {
        checkHeader(cells, line);
        continue;
      }
    }

    if (cells.length !== width) {
      throw new Error(`CSV line ${line}: expected ${width} columns, got ${cells.length}`);
    }
    const [tCell = "", ...chCells] = cells;
    const t = parseNumber(tCell, line, 1);
    const prev = frames.at(-1);
    if (prev !== undefined && t <= prev.t) {
      throw new Error(`CSV line ${line}: t_ms must increase (${t} after ${prev.t})`);
    }
    frames.push({ t, channels: chCells.map((c, j) => parseNumber(c, line, j + 2)) });
  }

  if (frames.length === 0) throw new Error("CSV contains no data rows");
  return frames;
}

export type CsvReplayOptions = {
  /** Time compression: recording ms per wall-clock ms. Default 1. */
  speed?: number;
  /** Wall-clock ms between checks for due rows. Default 50. */
  tickMs?: number;
  /** Restart at the end, continuing to advance `t`. Default false. */
  loop?: boolean;
};

export class CsvReplay implements SignalSource {
  static fromFile(path: string, options: CsvReplayOptions = {}): CsvReplay {
    return new CsvReplay(parseCsv(readFileSync(path, "utf8")), options);
  }

  readonly channelCount: number;
  /** Average signal time between the file's rows. */
  readonly readingIntervalMs: number;
  private readonly frames: readonly Frame[];
  private readonly speed: number;
  private readonly tickMs: number;
  private readonly loop: boolean;
  private readonly periodMs: number;
  private readonly listeners: ((f: Frame) => void)[] = [];
  private readonly endListeners: (() => void)[] = [];
  private timer: ReturnType<typeof setInterval> | undefined;
  private clock: number;
  private index = 0;
  private offset = 0;
  private ended = false;

  constructor(frames: readonly Frame[], options: CsvReplayOptions = {}) {
    const first = frames[0];
    const last = frames.at(-1);
    if (first === undefined || last === undefined) throw new Error("CsvReplay needs at least one frame");
    this.channelCount = first.channels.length;
    if (frames.some((f) => f.channels.length !== this.channelCount)) {
      throw new Error("CsvReplay: all frames must have the same channel count");
    }
    this.speed = options.speed ?? 1;
    this.tickMs = options.tickMs ?? 50;
    if (!(this.speed > 0) || !Number.isFinite(this.speed)) throw new RangeError(`speed must be positive, got ${this.speed}`);
    if (!(this.tickMs > 0) || !Number.isFinite(this.tickMs)) throw new RangeError(`tickMs must be positive, got ${this.tickMs}`);
    this.loop = options.loop ?? false;
    this.frames = frames;
    this.readingIntervalMs = frames.length > 1 ? (last.t - first.t) / (frames.length - 1) : SECOND;
    this.periodMs = last.t - first.t + this.readingIntervalMs;
    this.clock = first.t;
  }

  onFrame(cb: (f: Frame) => void): void {
    this.listeners.push(cb);
  }

  /** Called once when a non-looping replay runs out of rows. */
  onEnd(cb: () => void): void {
    this.endListeners.push(cb);
  }

  start(): void {
    if (this.timer !== undefined || this.ended) return;
    this.emitDue();
    if (this.ended) return;
    this.timer = setInterval(() => {
      this.clock += this.tickMs * this.speed;
      this.emitDue();
    }, this.tickMs);
  }

  stop(): void {
    clearInterval(this.timer);
    this.timer = undefined;
  }

  private emitDue(): void {
    for (;;) {
      const f = this.frames[this.index];
      if (f === undefined) {
        if (!this.loop) {
          this.ended = true;
          this.stop();
          for (const cb of this.endListeners) cb();
          return;
        }
        this.index = 0;
        this.offset += this.periodMs;
        continue;
      }
      if (f.t + this.offset > this.clock) return;
      this.index++;
      for (const cb of this.listeners) cb({ t: f.t + this.offset, channels: [...f.channels] });
    }
  }
}
