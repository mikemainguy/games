import { describe, expect, it } from "vitest";
import { type GitFacts, type GitRunner, CODE_FOLDERS, FETCH_TIMEOUT_MS, gatherFacts } from "../src/facts.ts";
import { formatWarnings, freshnessWarnings } from "../src/warnings.ts";

const facts = (overrides: Partial<GitFacts> = {}): GitFacts => ({
  branch: "main",
  ahead: 0,
  behind: 0,
  fetched: true,
  dirty: [],
  ...overrides,
});

describe("gatherFacts", () => {
  it("reads branch, fetches with a timeout, counts against origin/main and lists dirty code only", () => {
    const calls: { args: string[]; timeoutMs: number }[] = [];
    const git: GitRunner = (args, timeoutMs) => {
      calls.push({ args, timeoutMs });
      if (args[0] === "rev-parse") return { ok: true, stdout: "main\n" };
      if (args[0] === "fetch") return { ok: false, stdout: "" };
      if (args[0] === "rev-list") return { ok: true, stdout: "1\t3\n" };
      return { ok: true, stdout: "?? games/teeter/\n M packages/core/src/rng.ts\n" };
    };
    expect(gatherFacts(git)).toEqual({
      branch: "main",
      ahead: 1,
      behind: 3,
      fetched: false,
      dirty: ["?? games/teeter/", " M packages/core/src/rng.ts"],
    });
    expect(calls.find((c) => c.args[0] === "fetch")!.timeoutMs).toBe(FETCH_TIMEOUT_MS);
    // Anchored at the repo root, since it runs from inside a game's folder.
    expect(calls.at(-1)!.args).toEqual(["status", "--porcelain", "--", ...CODE_FOLDERS.map((f) => `:/${f}`)]);
  });

  it("reports unknown counts and no dirt when git can't answer", () => {
    const git: GitRunner = () => ({ ok: false, stdout: "" });
    expect(gatherFacts(git)).toEqual({ branch: "HEAD", ahead: null, behind: null, fetched: false, dirty: [] });
  });
});

describe("freshnessWarnings", () => {
  it("says nothing for an up-to-date, clean checkout", () => {
    expect(freshnessWarnings(facts())).toEqual([]);
    expect(formatWarnings([])).toBe("");
  });

  it("tells main to pull when behind, and to push when ahead", () => {
    const [behind, ahead] = freshnessWarnings(facts({ behind: 2, ahead: 1 }));
    expect(behind).toMatch(/2 commits behind origin\/main: .*git pull && pnpm install/);
    expect(ahead).toMatch(/1 local commit not on origin/);
  });

  it("tells a branch to merge or rebase, and notes when origin was unreachable", () => {
    const [w] = freshnessWarnings(facts({ branch: "teeter-materials", behind: 1, ahead: 4, fetched: false }));
    expect(w).toMatch(/Branch teeter-materials is 1 commit behind .*last fetch.*Merge or rebase/);
    expect(freshnessWarnings(facts({ branch: "feature", ahead: 4 }))).toEqual([]);
    expect(freshnessWarnings(facts({ branch: "HEAD", behind: 2 }))[0]).toMatch(/^This detached checkout is 2 commits behind/);
  });

  it("lists uncommitted work, summarising past five paths", () => {
    const dirty = ["?? games/teeter/", ...Array.from({ length: 6 }, (_, i) => ` M packages/p${i}.ts`)];
    const [w] = freshnessWarnings(facts({ dirty }));
    expect(w).toMatch(/^Uncommitted work: games\/teeter\/, packages\/p0.ts, .*packages\/p3.ts, and 2 more\./);
  });

  it("ignores unknown counts", () => {
    expect(freshnessWarnings(facts({ behind: null, ahead: null }))).toEqual([]);
  });

  it("formats warnings as one block", () => {
    expect(formatWarnings(["a", "b"])).toBe("\n⚠  check-fresh: this checkout may not match what's merged\n   • a\n   • b\n");
  });
});
