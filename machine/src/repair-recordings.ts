// npm run repair: cuts recordings (CSV) and session logs (JSON Lines) that a
// power cut left damaged back to their last whole line: the zero bytes at
// their end, a half-written last line, and a last row whose time goes back.
// Only the end of each file is read and changed, so large logs are quick.
// The removed bytes are kept beside the file until it reads again, then
// deleted; a file that still does not read is put back as it was. Files
// changed within the last minute are still being written, and empty ones (no
// rows: a run stopped at once) hold nothing to repair; both are left alone.
// repairRecordings is handed its folders; main uses data/recordings and data/sessions.
import { appendFileSync, closeSync, existsSync, openSync, readdirSync, readFileSync, readSync, rmSync, statSync, truncateSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { DEFAULT_SESSIONS_DIRECTORY } from "./logger.js";
import { parseCsv } from "./signal/index.js";

/** How much of a file's end is read: far more than the few kB a power cut damages. */
const TAIL_BYTES = 64 * 1024;
const NEWLINE = 0x0a;

type Kind = "csv" | "jsonl";

/** Reads `length` bytes of `path` from `from`. */
function readPart(path: string, from: number, length: number): Buffer {
  const file = openSync(path, "r");
  try {
    const buffer = Buffer.alloc(length);
    const read = readSync(file, buffer, 0, length, from);
    return buffer.subarray(0, read);
  } finally {
    closeSync(file);
  }
}

/** The CSV's column count, from its `t_ms,...` header near the start; undefined if it has none. */
function csvColumns(path: string): number | undefined {
  const start = readPart(path, 0, 4096).toString("utf8");
  const header = start.split("\n").find((line) => line.startsWith("t_ms"));
  return header?.split(",").length;
}

/** Whether a line that ends in a newline is whole: the right columns and time moving on (CSV), or JSON that reads (JSONL). */
function isWhole(kind: Kind, line: string, previous: string | undefined, columns: number | undefined): boolean {
  if (kind === "jsonl") {
    try {
      JSON.parse(line);
      return true;
    } catch {
      return false;
    }
  }
  const cells = line.split(",");
  if (columns === undefined || cells.length !== columns || !/^\d+$/.test(cells[0] ?? "")) return false;
  const before = previous?.split(",")[0];
  return before === undefined || !/^\d+$/.test(before) || Number(cells[0]) > Number(before);
}

/** How many bytes at the end of `tail` are damage: zero bytes, a line without its newline, a last line that is not whole. */
function damagedBytes(tail: Buffer, kind: Kind, columns: number | undefined): number {
  let end = tail.length;
  while (end > 0 && tail[end - 1] === 0) end--;
  if (end === 0) return tail.length;
  // Every line is written with its newline, so a last line without one was cut off.
  if (tail[end - 1] !== NEWLINE) end = tail.lastIndexOf(NEWLINE, end - 1) + 1;
  if (end > 0) {
    const lines = tail.subarray(0, end - 1).toString("utf8").split("\n");
    const last = lines[lines.length - 1] ?? "";
    if (!isWhole(kind, last, lines[lines.length - 2], columns)) end -= Buffer.byteLength(last) + 1;
  }
  return tail.length - end;
}

/** Whether the file holds any rows: a CSV line of data after its header, a log line after its names. */
function hasRows(path: string, kind: Kind): boolean {
  const start = readPart(path, 0, TAIL_BYTES).toString("utf8");
  return kind === "csv" ? /\n\d+,/.test(start) : /\n\{/.test(start);
}

/** Whether the file reads now: a CSV that parses, a log whose first and last lines are JSON. */
function reads(path: string, kind: Kind): boolean {
  try {
    if (kind === "csv") return parseCsv(readFileSync(path, "utf8")).length > 0;
    const size = statSync(path).size;
    const first = readPart(path, 0, Math.min(size, TAIL_BYTES)).toString("utf8").split("\n")[0] ?? "";
    const lines = readPart(path, Math.max(0, size - TAIL_BYTES), Math.min(size, TAIL_BYTES)).toString("utf8").trimEnd().split("\n");
    JSON.parse(first);
    JSON.parse(lines[lines.length - 1] ?? "");
    return true;
  } catch {
    return false;
  }
}

/** Repairs every damaged .csv and .jsonl in `directories`; returns a line for each file it repaired, left alone or could not repair. */
export function repairRecordings(directories: readonly string[], { now, stillWritingMs }: { now: number; stillWritingMs: number }): string[] {
  const report: string[] = [];
  for (const directory of directories) {
    if (!existsSync(directory)) continue;
    for (const name of readdirSync(directory).sort()) {
      const kind: Kind | undefined = name.endsWith(".csv") ? "csv" : name.endsWith(".jsonl") ? "jsonl" : undefined;
      const path = join(directory, name);
      if (kind === undefined) continue;
      const stats = statSync(path);
      const { size, mtimeMs } = stats;
      if (!stats.isFile() || size === 0 || !hasRows(path, kind)) continue;
      const from = Math.max(0, size - TAIL_BYTES);
      const damage = damagedBytes(readPart(path, from, size - from), kind, kind === "csv" ? csvColumns(path) : undefined);
      if (damage === 0) continue;
      if (now - mtimeMs < stillWritingMs) {
        report.push(`${name}: left alone, still being written`);
        continue;
      }
      // The removed bytes wait beside the file until it reads again.
      const backup = `${path}.before-repair`;
      writeFileSync(backup, readPart(path, size - damage, damage));
      truncateSync(path, size - damage);
      if (reads(path, kind)) {
        report.push(`${name}: removed ${damage} bytes (zero bytes or a cut-off last line)`);
      } else {
        appendFileSync(path, readFileSync(backup));
        report.push(`${name}: could not be repaired; left as it was`);
      }
      rmSync(backup);
    }
  }
  return report;
}

function main(): void {
  const directories = ["data/recordings", DEFAULT_SESSIONS_DIRECTORY];
  const report = repairRecordings(directories, { now: Date.now(), stillWritingMs: 60_000 });
  for (const line of report) console.log(line);
  console.log(report.length === 0 ? "nothing to repair" : `${report.length} file(s) reported`);
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) main();
