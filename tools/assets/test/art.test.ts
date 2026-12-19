import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { ART_LIMIT, artProblems, findArt } from "../src/art.ts";

describe("source art in git", () => {
  it("passes small sources and flags oversized files and Blender backups", () => {
    expect(artProblems([{ path: "games/a/art/elf.blend", bytes: 1000 }, { path: "games/a/art/skin.png", bytes: ART_LIMIT }])).toEqual([]);
    const problems = artProblems([
      { path: "games/a/art/elf.blend1", bytes: 10 },
      { path: "games/a/art/elf.blend12", bytes: 10 },
      { path: "games/a/art/elf.blend@", bytes: 10 },
      { path: "games/a/art/huge.blend", bytes: ART_LIMIT + 1 },
    ]);
    expect(problems).toHaveLength(4);
    expect(problems[3]).toMatch(/huge\.blend is 25\.0 MB.*LFS/);
  });

  it("finds every file under each game's art folder, and only there", () => {
    const root = mkdtempSync(join(tmpdir(), "art-"));
    mkdirSync(join(root, "games/one/art/textures"), { recursive: true });
    mkdirSync(join(root, "games/two/src"), { recursive: true });
    writeFileSync(join(root, "games/one/art/elf.blend"), "x");
    writeFileSync(join(root, "games/one/art/textures/skin.png"), "xy");
    writeFileSync(join(root, "games/two/src/main.ts"), "z");
    expect(findArt(root).sort((a, b) => a.path.localeCompare(b.path))).toEqual([
      { path: join("games/one/art/elf.blend"), bytes: 1 },
      { path: join("games/one/art/textures/skin.png"), bytes: 2 },
    ]);
  });

  it("holds for the repo's own source art", () => {
    const root = fileURLToPath(new URL("../../../", import.meta.url));
    expect(artProblems(findArt(root))).toEqual([]);
  });
});
