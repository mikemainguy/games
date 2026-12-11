import { describe, expect, it } from "vitest";
import { readSnapshotHeader } from "../src/freshness.ts";
import { docToMarkdown } from "../src/markdown.ts";
import { renderedDoc } from "./fixtures.ts";

describe("docToMarkdown", () => {
  const md = docToMarkdown(renderedDoc(42));

  it("starts with a generated header that round-trips doc id and seq", () => {
    expect(readSnapshotHeader(md)).toEqual({ doc: "doc-abc123", seq: 42 });
    expect(md).toContain("vrek_render_doc doc-abc123");
    expect(md).toContain("# Guide\n");
    expect(md).toContain("Framing prose.");
  });

  it("shows principles, decisions and goals in full, and issues as one line", () => {
    expect(md).toContain("### Be deterministic\n\n`pri-1` · active\n\nSame seed, same result.");
    expect(md).toContain("### No body\n\n`pri-2` · active\n");
    expect(md).toContain("### Use pnpm\n\n`dec-1` · recorded\n\nBecause.");
    expect(md).toContain("- **Build CI** (`iss-1`, open)");
    expect(md).not.toContain("long body");
  });

  it("marks empty queries and keeps text blocks", () => {
    expect(md).toContain("_None._");
    expect(md).toContain("## Principles");
    expect(md.endsWith("\n")).toBe(true);
    expect(md.endsWith("\n\n")).toBe(false);
  });

  it("is a pure function of the rendered doc", () => {
    expect(docToMarkdown(renderedDoc(42))).toBe(md);
  });

  it("omits an empty doc body", () => {
    const doc = renderedDoc(1);
    doc.doc.body = "  ";
    doc.blocks = [];
    expect(docToMarkdown(doc).trimEnd().split("\n").at(-1)).toMatch(/^> Snapshot/);
  });
});

describe("readSnapshotHeader", () => {
  it("rejects files without the generated first line", () => {
    expect(readSnapshotHeader("# Hand written\n")).toBeUndefined();
    expect(readSnapshotHeader("")).toBeUndefined();
  });
});
