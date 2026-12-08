// Tests for CSV parsing (header, comments, CRLF, loud errors with line numbers)
// and CsvReplay timing, end-of-file and looping, driven by fake timers.
import { afterEach, describe, expect, it, vi } from "vitest";
import { CsvReplay, csvHeader, formatCsvRow, parseCsv } from "./csv.js";
import type { Frame } from "./types.js";

describe("parseCsv", () => {
  it("parses rows with a header, comments, blank lines and CRLF", () => {
    const text = "t_ms,ch1,ch2\r\n# comment\r\n0,0.1,-0.2\r\n\r\n1000,0.3,0.4\r\n";
    expect(parseCsv(text)).toEqual([
      { t: 0, channels: [0.1, -0.2] },
      { t: 1000, channels: [0.3, 0.4] },
    ]);
  });

  it("plays back the channels of a recording with extra named columns after them, ignoring those columns", () => {
    const header = csvHeader(1, ["act", "spike"]);
    expect(header).toBe("t_ms,ch1,act,spike");
    const rows = [formatCsvRow({ t: 0, channels: [550.5] }, ["0.25", "1"]), formatCsvRow({ t: 200, channels: [551] }, ["", "0"])];
    expect(parseCsv([header, ...rows].join("\n"))).toEqual([
      { t: 0, channels: [550.5] },
      { t: 200, channels: [551] },
    ]);
  });

  it("reads the boards' activity, spikes and broken channels from act_chK, spike_chK and stand_ins columns, when a recording has them", () => {
    const text = [
      "# ch1=/sw/001 ch2=/sw/002a",
      "t_ms,ch1,ch2,act_ch1,act_ch2,spike_ch1,spike_ch2,stand_ins",
      "0,550,560,0.25,,0,1,ch2",
      "50,551,561,0.5,0.75,2,0,",
    ].join("\n");
    expect(parseCsv(text)).toEqual([
      { t: 0, channels: [550, 560], activity: [0.25, 0], spikes: [0, 1], broken: [false, true] },
      { t: 50, channels: [551, 561], activity: [0.5, 0.75], spikes: [2, 0], broken: [false, false] },
    ]);
  });

  it("accepts a file without a header", () => {
    expect(parseCsv("0,1\n1000,2")).toEqual([
      { t: 0, channels: [1] },
      { t: 1000, channels: [2] },
    ]);
  });

  it.each([
    ["wrong header", "time,ch1\n0,1", /line 1: header/],
    ["column count", "t_ms,ch1,ch2\n0,1,2\n1000,1", /line 3: expected 3 columns/],
    ["non-numeric", "0,1\n1000,abc", /line 2, column 2/],
    ["empty cell", "0,1\n1000,", /line 2, column 2/],
    ["non-increasing time", "0,1\n1000,2\n1000,3", /line 3: t_ms must increase/],
    ["no rows", "t_ms,ch1\n", /no data rows/],
    ["too many channels", ["0", ...Array.from({ length: 17 }, (_, i) => String(i))].join(","), /1–16 channel columns/],
  ])("fails loudly on %s", (_, text, message) => {
    expect(() => parseCsv(text)).toThrow(message);
  });
});

describe("CsvReplay", () => {
  const rows: Frame[] = [0, 1000, 2000, 3000].map((t) => ({ t, channels: [t / 1000, -t / 1000] }));

  afterEach(() => {
    vi.useRealTimers();
  });

  it("emits rows at recording time divided by speed, then stops and signals the end", () => {
    vi.useFakeTimers();
    const replay = new CsvReplay(rows, { speed: 2, tickMs: 500 });
    const seen: number[] = [];
    const end = vi.fn();
    replay.onFrame((f) => seen.push(f.t));
    replay.onEnd(end);

    replay.start();
    expect(seen).toEqual([0]);
    vi.advanceTimersByTime(1000);
    expect(seen).toEqual([0, 1000, 2000]);
    vi.advanceTimersByTime(5000);
    expect(seen).toEqual([0, 1000, 2000, 3000]);
    expect(end).toHaveBeenCalledOnce();
    expect(replay.channelCount).toBe(2);
  });

  it("keeps time increasing when looping", () => {
    vi.useFakeTimers();
    const replay = new CsvReplay(rows, { speed: 1, tickMs: 1000, loop: true });
    const seen: Frame[] = [];
    replay.onFrame((f) => seen.push(f));
    replay.start();
    vi.advanceTimersByTime(5000);
    replay.stop();
    expect(seen.map((f) => f.t)).toEqual([0, 1000, 2000, 3000, 4000, 5000]);
    expect(seen[4]?.channels).toEqual([0, -0]);
  });

  it("plays back the boards' activity and spikes with each frame", () => {
    vi.useFakeTimers();
    const replay = new CsvReplay([{ t: 0, channels: [550], activity: [0.5], spikes: [1], broken: [true] }], { tickMs: 1000 });
    const played: Frame[] = [];
    replay.onFrame((f) => played.push(f));
    replay.start();
    replay.stop();
    expect(played).toEqual([{ t: 0, channels: [550], activity: [0.5], spikes: [1], broken: [true] }]);
  });

  it("hands each listener a copy of the channels", () => {
    vi.useFakeTimers();
    const replay = new CsvReplay(rows, { tickMs: 1000 });
    replay.onFrame((f) => f.channels.fill(99));
    replay.start();
    replay.stop();
    expect(rows[0]?.channels).toEqual([0, -0]);
  });
});
