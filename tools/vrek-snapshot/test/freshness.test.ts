import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { checkSnapshots, logSeq } from "../src/freshness.ts";
import { docToMarkdown } from "../src/markdown.ts";
import { renderedDoc } from "./fixtures.ts";

const SNAPS = [{ doc: "doc-abc123", file: "docs/vrek/guide.md" }];

function repo(files: Record<string, string>): string {
  const root = mkdtempSync(join(tmpdir(), "vrek-snapshot-"));
  for (const [file, text] of Object.entries(files)) {
    mkdirSync(dirname(join(root, file)), { recursive: true });
    writeFileSync(join(root, file), text);
  }
  return root;
}
const log = (events: number) => Array.from({ length: events }, (_, i) => `{"id":"evt-${i}"}`).join("\n") + "\n";

describe("logSeq", () => {
  it("counts events, ignoring blank lines", () => {
    expect(logSeq(log(3))).toBe(3);
    expect(logSeq("a\n\n b \n")).toBe(2);
    expect(logSeq("")).toBe(0);
  });
});

describe("checkSnapshots", () => {
  it("passes when every snapshot is at the log's seq", () => {
    const root = repo({ ".vrek/log.ndjson": log(5), "docs/vrek/guide.md": docToMarkdown(renderedDoc(5)) });
    expect(checkSnapshots(root, SNAPS)).toEqual([]);
  });

  it("flags a snapshot behind the log", () => {
    const root = repo({ ".vrek/log.ndjson": log(6), "docs/vrek/guide.md": docToMarkdown(renderedDoc(5)) });
    expect(checkSnapshots(root, SNAPS)).toEqual([expect.stringMatching(/at seq 5 but .* is at 6/)]);
  });

  it("flags hand-edited, wrong-doc and missing snapshots, and a missing log", () => {
    expect(checkSnapshots(repo({ ".vrek/log.ndjson": log(1), "docs/vrek/guide.md": "# mine\n" }), SNAPS)).toEqual([
      expect.stringMatching(/no generated header/),
    ]);
    const wrongDoc = repo({ ".vrek/log.ndjson": log(1), "docs/vrek/guide.md": docToMarkdown(renderedDoc(1, "doc-other1")) });
    expect(checkSnapshots(wrongDoc, SNAPS)).toEqual([expect.stringMatching(/generated from doc-other1/)]);
    expect(checkSnapshots(repo({ ".vrek/log.ndjson": log(1) }), SNAPS)).toEqual([expect.stringMatching(/guide.md is missing/)]);
    expect(checkSnapshots(repo({}), SNAPS)).toEqual([expect.stringMatching(/log.ndjson is missing/)]);
  });
});

describe("this repo", () => {
  it("has committed snapshots that match the committed Vrek log (run pnpm vrek:snapshot if not)", () => {
    const root = fileURLToPath(new URL("../../../", import.meta.url));
    expect(checkSnapshots(root)).toEqual([]);
  });
});
