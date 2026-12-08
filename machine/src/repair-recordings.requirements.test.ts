// Requirement tests for npm run repair: a recording or session log cut short
// by a power cut (zero bytes at its end, or a last line half written) is cut
// back to its last whole line, keeping every whole line, and then reads; a
// whole file is left exactly as it is, and so is one still being written or
// an empty one (no rows); no backup is left behind; a file the repair cannot
// make readable is restored and reported.
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, utimesSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { repairRecordings } from "./repair-recordings.js";
import { parseCsv } from "./signal/index.js";

let directory: string;
beforeEach(() => {
  directory = mkdtempSync(join(tmpdir(), "standing-wave-machine-repair-"));
});
afterEach(() => rmSync(directory, { recursive: true, force: true }));

const MINUTE = 60_000;
const rows = (count: number, from = 0) =>
  Array.from({ length: count }, (_, i) => `${(from + i) * 200},550.1,560.2`).join("\n");
const recording = (body: string) => `# ch1=/sw/001a ch2=/sw/001b\nt_ms,ch1,ch2\n${body}`;
const sessionLine = (i: number) => JSON.stringify({ timestamp: "2026-11-23T12:00:00.000Z", simulatedTimeMs: i, outputs: [0.5, 0.5] });
const session = (count: number) => [JSON.stringify({ names: { measurements: [], outputs: ["a", "b"] } }), ...Array.from({ length: count }, (_, i) => sessionLine(i))].join("\n");
const zeros = (count: number) => "\0".repeat(count);

/** Writes a file as last changed `ageMs` ago (a power cut is long past by default). */
function write(name: string, content: string, ageMs = 10 * MINUTE): string {
  const path = join(directory, name);
  writeFileSync(path, content);
  const when = new Date(Date.now() - ageMs);
  utimesSync(path, when, when);
  return path;
}
const repair = () => repairRecordings([directory], { now: Date.now(), stillWritingMs: MINUTE });
const read = (path: string) => readFileSync(path, "utf8");

describe("a recording cut short by a power cut", () => {
  it("ending in zero bytes is cut back to its last whole row, keeping every row, and then reads", () => {
    const path = write("a.csv", recording(`${rows(50)}\n${zeros(2_000)}`));
    repair();
    expect(read(path)).toBe(recording(`${rows(50)}\n`));
    expect(parseCsv(read(path))).toHaveLength(50);
  });

  it("with its last row half written, before or without zero bytes, loses only that row", () => {
    const withZeros = write("b.csv", recording(`${rows(50)}\n10000,550.1,5${zeros(500)}`));
    const without = write("c.csv", recording(`${rows(50)}\n10000,55`));
    repair();
    for (const path of [withZeros, without]) expect(parseCsv(read(path))).toHaveLength(50);
  });

  it("whose last row went back in time loses that row", () => {
    const path = write("d.csv", recording(`${rows(50)}\n${200},550.1,560.2\n`));
    repair();
    expect(parseCsv(read(path))).toHaveLength(50);
  });
});

describe("a session log cut short by a power cut", () => {
  it("loses only its zero bytes and a half-written last line; every line then reads", () => {
    const path = write("s.jsonl", `${session(30)}\n${sessionLine(30).slice(0, 25)}${zeros(700)}`);
    repair();
    const lines = read(path).trim().split("\n");
    expect(lines).toHaveLength(31);
    for (const line of lines) expect(() => JSON.parse(line)).not.toThrow();
  });
});

describe("what repair leaves alone", () => {
  it("a whole file, byte for byte", () => {
    const csv = write("whole.csv", recording(`${rows(20)}\n`));
    const log = write("whole.jsonl", `${session(5)}\n`);
    const before = [statSync(csv).mtimeMs, statSync(log).mtimeMs];
    const report = repair();
    expect(read(csv)).toBe(recording(`${rows(20)}\n`));
    expect([statSync(csv).mtimeMs, statSync(log).mtimeMs]).toEqual(before);
    expect(report).toEqual([]);
  });

  it("a file still being written (changed within the last minute)", () => {
    const content = recording(`${rows(20)}\n10000,55`);
    const path = write("live.csv", content, 5_000);
    const report = repair();
    expect(read(path)).toBe(content);
    expect(report.join("\n")).toMatch(/live\.csv.*still being written/);
  });

  it("an empty recording (no rows, even a cut-off header), quietly", () => {
    const cutHeader = write("cut.csv", "# ch1=/sw/001a ch2=/sw/001b\nt_ms,ch1,c");
    const commentOnly = write("comment.csv", `# ch1=/sw/001a\n${zeros(300)}`);
    const before = [read(cutHeader), read(commentOnly)];
    expect(repair()).toEqual([]);
    expect([read(cutHeader), read(commentOnly)]).toEqual(before);
  });

  it("no backup behind it", () => {
    write("a.csv", recording(`${rows(50)}\n${zeros(2_000)}`));
    repair();
    expect(readdirSync(directory)).toEqual(["a.csv"]);
  });
});

describe("reporting", () => {
  it("says what it cut from each file", () => {
    write("a.csv", recording(`${rows(50)}\n${zeros(2_000)}`));
    expect(repair().join("\n")).toMatch(/a\.csv: removed 2000 bytes/);
  });

  it("restores a file it cannot make readable, and says so", () => {
    // Damaged at the end, but also in the middle (a time repeated), which repair does not touch.
    const content = recording(`${rows(10)}\n${rows(10, 9)}\n${zeros(300)}`);
    const path = write("middle.csv", content);
    const report = repair();
    expect(read(path)).toBe(content);
    expect(existsSync(`${path}.before-repair`)).toBe(false);
    expect(report.join("\n")).toMatch(/middle\.csv.*could not be repaired/);
  });
});
