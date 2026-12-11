import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { LOG_FILE, SNAPSHOTS, logSeq } from "./freshness.ts";
import { docToMarkdown } from "./markdown.ts";
import type { CallTool, RenderedDoc } from "./vrek.ts";

export interface SnapshotResult {
  seq: number;
  files: string[];
}

/**
 * Exports the Vrek log to .vrek/log.ndjson and renders each mirrored doc to
 * Markdown, all at the same seq. If Vrek changes mid-run, it tries again.
 */
export async function writeSnapshots(
  root: string,
  callTool: CallTool,
  snapshots: readonly { doc: string; file: string }[] = SNAPSHOTS,
  attempts = 3,
): Promise<SnapshotResult> {
  for (let attempt = 1; attempt <= attempts; attempt++) {
    const logPath = join(root, LOG_FILE);
    mkdirSync(dirname(logPath), { recursive: true });
    await callTool("vrek_export", { out: logPath });
    const seq = logSeq(readFileSync(logPath, "utf8"));

    const rendered = await Promise.all(snapshots.map(({ doc }) => callTool<RenderedDoc>("vrek_render_doc", { id: doc })));
    if (rendered.some((r) => r.at_seq !== seq)) continue; // Vrek moved on between export and render

    snapshots.forEach(({ file }, i) => {
      const path = join(root, file);
      mkdirSync(dirname(path), { recursive: true });
      writeFileSync(path, docToMarkdown(rendered[i]!));
    });
    return { seq, files: snapshots.map(({ file }) => file) };
  }
  throw new Error(`Vrek kept changing during ${attempts} snapshot attempts; try again when it is quiet`);
}
