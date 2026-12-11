import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { HEADER_PATTERN } from "./markdown.ts";

/** The Vrek docs mirrored into the repo, and where. */
export const SNAPSHOTS = [
  { doc: "doc-048zs11", file: "docs/vrek/framework-guide.md" },
  { doc: "doc-ncy1dg6", file: "docs/vrek/plan.md" },
] as const;

export const LOG_FILE = ".vrek/log.ndjson";

/** Number of events in an exported log: one per non-empty line. Equals Vrek's seq at export time. */
export function logSeq(ndjson: string): number {
  return ndjson.split("\n").filter((line) => line.trim() !== "").length;
}

export function readSnapshotHeader(markdown: string): { doc: string; seq: number } | undefined {
  const match = HEADER_PATTERN.exec(markdown.split("\n", 1)[0] ?? "");
  return match ? { doc: match[1]!, seq: Number(match[2]) } : undefined;
}

/**
 * Checks the committed snapshots against the committed log, offline: each
 * snapshot must exist, be generated from its doc, and be at the log's seq.
 * Returns the problems found; empty means fresh.
 */
export function checkSnapshots(root: string, snapshots: readonly { doc: string; file: string }[] = SNAPSHOTS): string[] {
  const logPath = join(root, LOG_FILE);
  if (!existsSync(logPath)) return [`${LOG_FILE} is missing: run pnpm vrek:snapshot`];
  const seq = logSeq(readFileSync(logPath, "utf8"));
  const problems: string[] = [];
  for (const { doc, file } of snapshots) {
    const path = join(root, file);
    if (!existsSync(path)) {
      problems.push(`${file} is missing: run pnpm vrek:snapshot`);
      continue;
    }
    const header = readSnapshotHeader(readFileSync(path, "utf8"));
    if (!header) problems.push(`${file} has no generated header: it was edited by hand or not generated`);
    else if (header.doc !== doc) problems.push(`${file} was generated from ${header.doc}, expected ${doc}`);
    else if (header.seq !== seq) problems.push(`${file} is at seq ${header.seq} but ${LOG_FILE} is at ${seq}: run pnpm vrek:snapshot`);
  }
  return problems;
}
