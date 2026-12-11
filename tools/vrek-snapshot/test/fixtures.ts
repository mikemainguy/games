import type { RenderedDoc, VrekNode } from "../src/vrek.ts";

export const node = (id: string, kind: string, title: string, body = "", status = "active"): VrekNode => ({
  id,
  kind,
  title,
  body,
  status,
});

export function renderedDoc(seq: number, id = "doc-abc123"): RenderedDoc {
  return {
    doc: { id, title: "Guide", body: "Framing prose." },
    at_seq: seq,
    blocks: [
      { block: { type: "text", text: "## Principles" }, resolved: null },
      {
        block: { type: "query" },
        resolved: [node("pri-1", "principle", "Be deterministic", "Same seed, same result."), node("pri-2", "principle", "No body")],
      },
      { block: { type: "text", text: "## Open" }, resolved: null },
      { block: { type: "query" }, resolved: [node("iss-1", "issue", "Build CI", "long body", "open")] },
      { block: { type: "query" }, resolved: [] },
      { block: { type: "node", id: "dec-1" }, resolved: node("dec-1", "decision", "Use pnpm", "Because.", "recorded") },
      { block: { type: "node", id: "gone" }, resolved: null },
    ],
  };
}
