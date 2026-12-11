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

/** Code that imports `name` from `source` and uses it, so only the import rule can fire. */
const uses = (name: string, source = "@babylonjs/core") => `import { ${name} } from "${source}";\nexport const x = ${name};\n`;

describe("sim code may use headless Babylon but not rendering (dec-92zry1n)", () => {
  it.each([
    "Scene",
    "NullEngine",
    "TransformNode",
    "Mesh",
    "MeshBuilder",
    "Vector3",
    "Quaternion",
    "Matrix",
    "Color3",
    "PhysicsAggregate",
    "PhysicsBody",
    "PhysicsShapeBox",
    "PhysicsShapeType",
    "PhysicsMotionType",
    "PhysicsMaterial",
    "Observable",
  ])("allows %s from @babylonjs/core in src/sim", async (name) => {
    expect(await lint(game, sim, uses(name))).toEqual([]);
  });

  it("allows headless deep imports and the physics plugin in src/sim", async () => {
    expect(await lint(game, sim, uses("TransformNode", "@babylonjs/core/Meshes/transformNode"))).toEqual([]);
    expect(await lint(game, sim, uses("RapierPlugin", "@rapierphysicsplugin/client"))).toEqual([]);
  });

  it.each([
    "Engine",
    "ThinEngine",
    "WebGPUEngine",
    "StandardMaterial",
    "PBRMaterial",
    "ShaderMaterial",
    "Texture",
    "DynamicTexture",
    "ArcRotateCamera",
    "FreeCamera",
    "HemisphericLight",
    "DirectionalLight",
    "ShadowGenerator",
    "GlowLayer",
    "BoundingBoxRenderer",
    "DefaultRenderingPipeline",
    "BlurPostProcess",
    "ParticleSystem",
    "SceneLoader",
    "ImportMeshAsync",
    "LoadAssetContainerAsync",
    "AppendSceneAsync",
  ])("rejects %s from @babylonjs/core in src/sim", async (name) => {
    expect(await lint(game, sim, uses(name))).toEqual(["no-restricted-imports"]);
  });

  it("rejects a type-only rendering import in src/sim", async () => {
    const code = 'import type { Camera } from "@babylonjs/core";\nexport type C = Camera;\n';
    expect(await lint(game, sim, code)).toEqual(["no-restricted-imports"]);
  });

  it("rejects a namespace import of @babylonjs/core in src/sim, which would pull in rendering names", async () => {
    const code = 'import * as BABYLON from "@babylonjs/core";\nexport const b = BABYLON;\n';
    expect(await lint(game, sim, code)).toEqual(["no-restricted-imports"]);
  });

  it.each([
    ["StandardMaterial", "@babylonjs/core/Materials/standardMaterial"],
    ["Texture", "@babylonjs/core/Materials/Textures/texture"],
    ["FreeCamera", "@babylonjs/core/Cameras/freeCamera"],
    ["PointLight", "@babylonjs/core/Lights/pointLight"],
    ["Engine", "@babylonjs/core/Engines/engine"],
    ["WebGPUEngine", "@babylonjs/core/Engines/webgpuEngine"],
    ["GlowLayer", "@babylonjs/core/Layers/glowLayer"],
    ["ParticleSystem", "@babylonjs/core/Particles/particleSystem"],
    ["SceneLoader", "@babylonjs/core/Loading/sceneLoader"],
    ["AdvancedDynamicTexture", "@babylonjs/gui"],
    ["Button", "@babylonjs/gui/2D/controls/button"],
    ["GLTFFileLoader", "@babylonjs/loaders"],
    ["GridMaterial", "@babylonjs/materials"],
    ["Inspector", "@babylonjs/inspector"],
    ["Vector3", "babylonjs"],
  ])("rejects %s from %s in src/sim", async (name, source) => {
    expect(await lint(game, sim, uses(name, source))).toEqual(["no-restricted-imports"]);
  });

  it("allows rendering in src/view", async () => {
    expect(await lint(game, view, uses("StandardMaterial"))).toEqual([]);
    expect(await lint(game, view, uses("AdvancedDynamicTexture", "@babylonjs/gui"))).toEqual([]);
  });

  it("rejects rendering anywhere in src/ of a pure-sim package like core or physics", async () => {
    const pure = [simBoundary(["src/**"])];
    expect(await lint("packages/core", "src/loop.ts", uses("ArcRotateCamera"), pure)).toEqual(["no-restricted-imports"]);
    expect(await lint("packages/core", "src/loop.ts", uses("NullEngine"), pure)).toEqual([]);
  });
});

describe("sim code may not import from the view (pri-w7jevfq)", () => {
  it.each(["../view/hud", "../view", "./view/input", "../../src/view/main", "../ui/view/panel"])(
    "rejects src/sim importing %s",
    async (source) => {
      expect(await lint(game, sim, uses("x", source))).toEqual(["no-restricted-imports"]);
    },
  );

  it.each(["./rules", "../sim/world", "./preview", "./viewport", "@g/render"])("allows src/sim importing %s", async (source) => {
    expect(await lint(game, sim, uses("x", source))).toEqual([]);
  });

  it("allows src/view importing the sim", async () => {
    expect(await lint(game, view, uses("createWorld", "../sim/world"))).toEqual([]);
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
