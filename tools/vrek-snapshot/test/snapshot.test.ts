import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it, vi } from "vitest";
import { checkSnapshots } from "../src/freshness.ts";
import { writeSnapshots } from "../src/snapshot.ts";
import type { CallTool } from "../src/vrek.ts";
import { renderedDoc } from "./fixtures.ts";

const SNAPS = [
  { doc: "doc-abc123", file: "docs/vrek/a.md" },
  { doc: "doc-def456", file: "docs/vrek/b.md" },
];

/** A fake Vrek whose seq advances by `drift` after each export, for the first `drifts` exports. */
function fakeVrek(seq: number, { drift = 0, drifts = 0 } = {}) {
  let exports = 0;
  const call = vi.fn(async (name: string, args: Record<string, unknown>) => {
    if (name === "vrek_export") {
      writeFileSync(String(args.out), Array.from({ length: seq }, (_, i) => `{"n":${i}}`).join("\n") + "\n");
      if (exports++ < drifts) seq += drift;
      return { events: seq };
    }
    return renderedDoc(seq, String(args.id));
  });
  return call as unknown as CallTool & typeof call;
}

describe("writeSnapshots", () => {
  it("exports the log and writes each doc at the same seq, which then checks fresh", async () => {
    const root = mkdtempSync(join(tmpdir(), "vrek-write-"));
    const result = await writeSnapshots(root, fakeVrek(7), SNAPS);
    expect(result).toEqual({ seq: 7, files: ["docs/vrek/a.md", "docs/vrek/b.md"] });
    expect(readFileSync(join(root, "docs/vrek/b.md"), "utf8")).toContain("from Vrek doc-def456 at seq 7");
    expect(checkSnapshots(root, SNAPS)).toEqual([]);
  });

  it("retries when Vrek changes between export and render", async () => {
    const root = mkdtempSync(join(tmpdir(), "vrek-write-"));
    const vrek = fakeVrek(7, { drift: 1, drifts: 1 });
    expect((await writeSnapshots(root, vrek, SNAPS)).seq).toBe(8);
    expect(vrek.mock.calls.filter(([name]) => name === "vrek_export")).toHaveLength(2);
  });

  it("gives up if Vrek never settles", async () => {
    const root = mkdtempSync(join(tmpdir(), "vrek-write-"));
    await expect(writeSnapshots(root, fakeVrek(7, { drift: 1, drifts: 99 }), SNAPS, 2)).rejects.toThrow(/kept changing/);
  });
});
