import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { addToPortal, copyTemplate, renameGame, renderSpec, titleFromSlug, writeSpec } from "../src/scaffold.ts";
import { fixtureRepo } from "./fixtures.ts";

const read = (root: string, file: string) => readFileSync(join(root, file), "utf8");
const json = (root: string, file: string) => JSON.parse(read(root, file)) as Record<string, unknown>;

describe("titleFromSlug", () => {
  it("title-cases each word", () => {
    expect(titleFromSlug("push-ball")).toBe("Push Ball");
    expect(titleFromSlug("x2")).toBe("X2");
  });
});

describe("copyTemplate", () => {
  it("copies source, tests and config, but not installs, builds or the template's spec", () => {
    const root = fixtureRepo();
    expect(copyTemplate(root, "demo")).toBe("games/demo");
    for (const file of ["package.json", "game.json", "CLAUDE.md", "index.html", "src/sim/world.ts", "test/world.test.ts"]) {
      expect(existsSync(join(root, "games/demo", file)), file).toBe(true);
    }
    for (const skipped of ["node_modules", "dist", "SPEC.md"]) {
      expect(existsSync(join(root, "games/demo", skipped)), skipped).toBe(false);
    }
  });
});

describe("renameGame", () => {
  it("gives the copy the new game's identity, as a draft", () => {
    const root = fixtureRepo();
    copyTemplate(root, "push-ball");
    renameGame(join(root, "games/push-ball"), { slug: "push-ball", title: 'Push "Ball" <2>' }, "iss-abc1234");
    expect(json(root, "games/push-ball/package.json").name).toBe("@game/push-ball");
    expect(json(root, "games/push-ball/game.json")).toMatchObject({
      slug: "push-ball",
      title: 'Push "Ball" <2>',
      status: "draft",
      released: null,
      vrekIssue: "iss-abc1234",
    });
    expect(read(root, "games/push-ball/index.html")).toContain("<title>Push &quot;Ball&quot; &lt;2&gt;</title>");
    const claude = read(root, "games/push-ball/CLAUDE.md");
    expect(claude.startsWith('# Game: Push "Ball" <2>\n\nBuilt from SPEC.md.')).toBe(true);
    expect(claude).not.toContain("starting point for every new one");
    expect(claude).toContain("## Layout");
  });
});

describe("renderSpec / writeSpec", () => {
  it("fills in the title, slug and spec date, leaving the rest to write", () => {
    const spec = renderSpec("# <Title>\n\n- **Slug:** `<slug>`\n- **Spec written:** YYYY-MM-DD\n- **Target ship date:** YYYY-MM-DD", { slug: "demo", title: "Demo" }, "2026-12-11");
    expect(spec).toBe("# Demo\n\n- **Slug:** `demo`\n- **Spec written:** 2026-12-11\n- **Target ship date:** YYYY-MM-DD");
  });

  it("writes SPEC.md from the real spec template", () => {
    const root = fixtureRepo();
    copyTemplate(root, "demo");
    writeSpec(root, "games/demo", { slug: "demo", title: "Demo" }, "2026-12-11");
    const spec = read(root, "games/demo/SPEC.md");
    expect(spec).toMatch(/^# Demo$/m);
    expect(spec).toContain("**Spec written:** 2026-12-11");
    expect(spec).toContain("## Test plan");
  });
});

describe("addToPortal", () => {
  it("adds the game as a sorted portal dependency", () => {
    const root = fixtureRepo();
    addToPortal(root, "alpha");
    expect(Object.keys(json(root, "apps/portal/package.json").devDependencies as object)).toEqual([
      "@game/alpha",
      "@game/template",
      "wrangler",
    ]);
  });
});
