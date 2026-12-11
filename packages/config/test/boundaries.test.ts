import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { ESLint, type Linter } from "eslint";
import { describe, expect, it } from "vitest";
import { defineEslintConfig, simBoundary } from "../eslint.js";
import { findPackageRoot } from "../rules/no-package-escape.js";

const fixtures = fileURLToPath(new URL("./fixtures/", import.meta.url));

/** Lints `code` as if it lived at `file` inside the fixture package `pkg`; returns rule ids hit. */
async function lint(pkg: string, file: string, code: string, extra: Linter.Config[] = []) {
  const cwd = join(fixtures, pkg);
  const eslint = new ESLint({ cwd, overrideConfigFile: true, overrideConfig: defineEslintConfig(...extra) });
  const [result] = await eslint.lintText(code, { filePath: join(cwd, file) });
  return result?.messages.map((m) => m.ruleId) ?? [];
}

const game = "games/alpha";
const sim = "src/sim/world.ts";
const view = "src/view/scene.ts";

describe("sim code may not depend on Babylon (dec-8ca6akc)", () => {
  const importBabylon = 'import { Vector3 } from "@babylonjs/core";\nexport const v = new Vector3();\n';

  it("rejects a Babylon import in a game's src/sim", async () => {
    expect(await lint(game, sim, importBabylon)).toEqual(["no-restricted-imports"]);
  });

  it("rejects a type-only Babylon import in src/sim", async () => {
    const code = 'import type { Vector3 } from "@babylonjs/core";\nexport type V = Vector3;\n';
    expect(await lint(game, sim, code)).toEqual(["no-restricted-imports"]);
  });

  it("rejects the legacy babylonjs package in src/sim", async () => {
    const code = 'import * as B from "babylonjs";\nexport const b = B;\n';
    expect(await lint(game, sim, code)).toEqual(["no-restricted-imports"]);
  });

  it("allows Babylon in src/view", async () => {
    expect(await lint(game, view, importBabylon)).toEqual([]);
  });

  it("allows Rapier in src/sim", async () => {
    const code = 'import RAPIER from "@dimforge/rapier3d-compat";\nexport const r = RAPIER;\n';
    expect(await lint(game, sim, code)).toEqual([]);
  });

  it("rejects Babylon anywhere in src/ of a pure-sim package like core or physics", async () => {
    const pure = [simBoundary(["src/**"])];
    expect(await lint("packages/core", "src/loop.ts", importBabylon, pure)).toEqual(["no-restricted-imports"]);
  });
});

describe("sim code must be deterministic (pri-t6n2ecr)", () => {
  it.each([
    ["Math.random()", "no-restricted-properties"],
    ["Date.now()", "no-restricted-properties"],
    ["performance.now()", "no-restricted-properties"],
    ["crypto.getRandomValues(new Uint8Array(4))", "no-restricted-properties"],
    ["crypto.randomUUID()", "no-restricted-properties"],
    ["new Date()", "no-restricted-syntax"],
    ["setTimeout(() => 0, 16)", "no-restricted-globals"],
    ["setInterval(() => 0, 16)", "no-restricted-globals"],
    ["requestAnimationFrame(() => 0)", "no-restricted-globals"],
  ])("rejects %s in src/sim", async (expr, rule) => {
    expect(await lint(game, sim, `export const x = ${expr};\n`)).toEqual([rule]);
  });

  it("allows new Date(fixed) in src/sim, which is deterministic", async () => {
    expect(await lint(game, sim, "export const epoch = new Date(0);\n")).toEqual([]);
  });

  it("allows Math.random in src/view", async () => {
    expect(await lint(game, view, "export const x = Math.random();\n")).toEqual([]);
  });
});

describe("games may not import other games (dec-2749wtf)", () => {
  it("rejects importing another game by package name, from any file", async () => {
    const code = 'import { score } from "@game/beta";\nexport const s = score;\n';
    expect(await lint(game, view, code)).toEqual(["no-restricted-imports"]);
    expect(await lint(game, sim, code)).toEqual(["no-restricted-imports"]);
  });

  it("rejects importing a game from a framework package", async () => {
    const code = 'import { score } from "@game/beta";\nexport const s = score;\n';
    expect(await lint("packages/core", "src/loop.ts", code)).toEqual(["no-restricted-imports"]);
  });

  it.each([
    ['import { score } from "../../../beta/src/score";\nexport const s = score;\n', "import"],
    ['export { score } from "../../../beta/src/score";\n', "export-from"],
    ['export * from "../../../beta/src/score";\n', "export-all"],
    ['export const load = () => import("../../../beta/src/score");\n', "dynamic import"],
  ])("rejects a relative path into another game (%#: %s)", async (code) => {
    expect(await lint(game, view, code)).toEqual(["g/no-package-escape"]);
  });

  it("allows relative imports inside the same package", async () => {
    const code = 'import { step } from "../sim/world";\nexport const s = step;\n';
    expect(await lint(game, view, code)).toEqual([]);
  });

  it("allows framework imports by package name", async () => {
    const code = 'import { loop } from "@g/core";\nexport const l = loop;\n';
    expect(await lint(game, sim, code)).toEqual([]);
  });
});

describe("findPackageRoot", () => {
  it("finds the nearest package.json directory", () => {
    expect(findPackageRoot(join(fixtures, game, "src/sim"))).toBe(join(fixtures, game));
  });

  it("returns null when no package.json exists above the directory", () => {
    expect(findPackageRoot(join(tmpdir(), "no-package-here"))).toBeNull();
  });
});
