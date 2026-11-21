// CSV format `t_ms,ch1..chN` (mV), optionally followed by extra named columns:
// `act_chK`, `spike_chK` (a board's own activity and spikes) and `stand_ins`
// (broken channels, e.g. "ch2 ch5") are read into each Frame; others are ignored. parseCsv() and
// CsvReplay (a SignalSource that plays rows back at `speed`, optionally
// looping), plus csvHeader() and formatCsvRow() for writing the same format.
// readChannelNames() reads the `# ch1=/sw/001a ch2=...` comment naming each column's board channel.
// Fails loudly on malformed input; never guesses missing values.
import { readFileSync } from "node:fs";
import { MAX_CHANNELS, SECOND, type Frame, type SignalSource } from "./types.js";

export function csvHeader(channelCount: number, extraColumns: readonly string[] = []): string {
  return ["t_ms", ...Array.from({ length: channelCount }, (_, i) => `ch${i + 1}`), ...extraColumns].join(",");
}

/** One row, mV to 6 decimal places (a nanovolt), then any extra cells as given; no trailing newline. */
export function formatCsvRow(frame: Frame, extraCells: readonly string[] = []): string {
  return [String(Math.round(frame.t)), ...frame.channels.map((mv) => mv.toFixed(6)), ...extraCells].join(",");
}

function parseNumber(cell: string, line: number, col: number): number {
  const v = cell.trim() === "" ? NaN : Number(cell);
  if (!Number.isFinite(v)) throw new Error(`CSV line ${line}, column ${col}: not a number: "${cell}"`);
  return v;
}

/** Checks `t_ms,ch1..chN[,extra...]`; returns N and the column names. Extra columns must be named but not chN. */
function readHeader(cells: string[], line: number): { channelCount: number; names: string[] } {
  const actual = cells.map((c) => c.trim());
  let channelCount = 0;
  while (actual[channelCount + 1] === `ch${channelCount + 1}`) channelCount++;
  const extras = actual.slice(channelCount + 1);
  if (actual[0] !== "t_ms" || channelCount === 0 || extras.some((name) => name === "" || /^ch\d+$/.test(name))) {
    const expected = ["t_ms", ...cells.slice(1).map((_, i) => `ch${i + 1}`)];
    throw new Error(`CSV line ${line}: header must be "${expected.join(",")}", got "${actual.join(",")}"`);
  }
  return { channelCount, names: actual };
}

/** Where the `<prefix>_ch1..N` columns are, if the header has all of them. */
function boardColumns(names: readonly string[], prefix: string, channelCount: number): number[] | undefined {
  const at = Array.from({ length: channelCount }, (_, i) => names.indexOf(`${prefix}_ch${i + 1}`));
  return at.every((index) => index > 0) ? at : undefined;
}

/** The board channel each `chK` column came from, from a `# ch1=/sw/001a ch2=...` comment line; undefined if there is none. */
export function readChannelNames(text: string): string[] | undefined {
  const line = text.split(/\r?\n/).find((candidate) => /^#\s*ch1=/.test(candidate.trim()));
  if (line === undefined) return undefined;
  const names: string[] = [];
  for (const [, column, name] of line.matchAll(/ch(\d+)=(\S+)/g)) names[Number(column) - 1] = name ?? "";
  return names;
}

/** Parse `t_ms,ch1..chN` (mV). The header row is optional; `#` lines are comments. */
export function parseCsv(text: string): Frame[] {
  const frames: Frame[] = [];
  let width: number | undefined;
  let channelCount = 0;
  let activityAt: number[] | undefined;
  let spikesAt: number[] | undefined;
  let standInsAt = -1;
  const lines = text.split(/\r?\n/);

  for (const [i, raw] of lines.entries()) {
    const line = i + 1;
    if (raw.trim() === "" || raw.trimStart().startsWith("#")) continue;
    const cells = raw.split(",");

    if (width === undefined) {
      width = cells.length;
      const isHeader = !Number.isFinite(Number(cells[0]?.trim() || NaN));
      const header = isHeader ? readHeader(cells, line) : undefined;
      channelCount = header?.channelCount ?? width - 1;
      activityAt = header && boardColumns(header.names, "act", channelCount);
      spikesAt = header && boardColumns(header.names, "spike", channelCount);
      standInsAt = header?.names.indexOf("stand_ins") ?? -1;
      if (channelCount < 1 || channelCount > MAX_CHANNELS) {
        throw new Error(`CSV line ${line}: need 1–${MAX_CHANNELS} channel columns, got ${channelCount}`);
      }
      if (isHeader) continue;
    }

    if (cells.length !== width) {
      throw new Error(`CSV line ${line}: expected ${width} columns, got ${cells.length}`);
    }
    const [tCell = "", ...rest] = cells;
    const chCells = rest.slice(0, channelCount);
    const t = parseNumber(tCell, line, 1);
    const prev = frames.at(-1);
    if (prev !== undefined && t <= prev.t) {
      throw new Error(`CSV line ${line}: t_ms must increase (${t} after ${prev.t})`);
    }
    const frame: Frame = { t, channels: chCells.map((c, j) => parseNumber(c, line, j + 2)) };
    // An activity not yet known is written empty; read it as 0.
    if (activityAt) frame.activity = activityAt.map((at) => (cells[at]?.trim() ? parseNumber(cells[at] ?? "", line, at + 1) : 0));
    if (spikesAt) frame.spikes = spikesAt.map((at) => parseNumber(cells[at] ?? "", line, at + 1));
    if (standInsAt > 0) {
      const named = new Set((cells[standInsAt] ?? "").trim().split(/\s+/));
      frame.broken = chCells.map((_, j) => named.has(`ch${j + 1}`));
    }
    frames.push(frame);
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
  /** The board channel each column came from, if the file says (fromFile reads it). */
  channelNames?: readonly string[];
};

export class CsvReplay implements SignalSource {
  static fromFile(path: string, options: CsvReplayOptions = {}): CsvReplay {
    const text = readFileSync(path, "utf8");
    const channelNames = readChannelNames(text);
    return new CsvReplay(parseCsv(text), { ...options, ...(channelNames && { channelNames }) });
  }

  readonly channelCount: number;
  /** The board channel each column came from, if the file says. */
  readonly channelNames: readonly string[] | undefined;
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
    this.channelNames = options.channelNames;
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
      for (const cb of this.listeners) {
        cb({
          t: f.t + this.offset,
          channels: [...f.channels],
          ...(f.activity && { activity: [...f.activity] }),
          ...(f.spikes && { spikes: [...f.spikes] }),
          ...(f.broken && { broken: [...f.broken] }),
        });
      }
    }
  }
}
