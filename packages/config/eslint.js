import js from "@eslint/js";
import { defineConfig } from "eslint/config";
import globals from "globals";
import tseslint from "typescript-eslint";
import { noPackageEscape } from "./rules/no-package-escape.js";

/** Default location of sim code inside a game or template package (dec-92zry1n). */
export const SIM_FILES = ["src/sim/**"];

const gamePackages = {
  group: ["@game/*"],
  message: "Games are not importable. Move shared code into a framework package in packages/ (dec-2749wtf).",
};

const noRendering = "Sim code is headless: keep rendering in src/view (dec-92zry1n).";

/** Whole packages that only exist to render or load visuals. */
const renderingPackages = {
  group: [
    "@babylonjs/gui",
    "@babylonjs/gui/**",
    "@babylonjs/loaders",
    "@babylonjs/loaders/**",
    "@babylonjs/materials",
    "@babylonjs/materials/**",
    "@babylonjs/inspector",
    "@babylonjs/inspector/**",
    "@babylonjs/post-processes",
    "@babylonjs/post-processes/**",
    "@babylonjs/procedural-textures",
    "@babylonjs/procedural-textures/**",
    "babylonjs",
    "babylonjs-*",
  ],
  message: noRendering,
};

/** Deep imports into the rendering parts of @babylonjs/core. */
const renderingDeepImports = {
  group: [
    "@babylonjs/core/Materials/**",
    "@babylonjs/core/Cameras/**",
    "@babylonjs/core/Lights/**",
    "@babylonjs/core/PostProcesses/**",
    "@babylonjs/core/Rendering/**",
    "@babylonjs/core/Layers/**",
    "@babylonjs/core/Particles/**",
    "@babylonjs/core/Loading/**",
    "@babylonjs/core/Engines/engine*",
    "@babylonjs/core/Engines/thinEngine*",
    "@babylonjs/core/Engines/webgpuEngine*",
  ],
  message: noRendering,
};

/**
 * Rendering names imported from the @babylonjs/core barrel. Matched by name
 * shape so new Babylon classes are covered without a list to maintain.
 * PhysicsMaterial is physics, not rendering, and stays allowed.
 */
const renderingNames = {
  // regex, not group: a group would also match every deep path, double-reporting them.
  regex: "^@babylonjs/core$",
  importNamePattern: [
    "^(Engine|ThinEngine|WebGPUEngine|SceneLoader|ImportMeshAsync|LoadAssetContainerAsync|AppendSceneAsync)$",
    "|^(?!Physics).*Material$",
    "|Texture$|Camera$|Light$|Layer$|Renderer$|Pipeline$|PostProcess$|ParticleSystem$|^ShadowGenerator$",
  ].join(""),
  message: noRendering,
};

/** Relative imports into a view folder: the sim must never depend on the view (pri-w7jevfq). */
const viewImports = {
  regex: "^\\.{1,2}/(?:.*/)?view(?:/|$)",
  message: "Sim code must not import from src/view: the view depends on the sim, never the reverse (pri-w7jevfq).",
};

const nondeterministic = "Sim code must be deterministic (pri-t6n2ecr):";

/**
 * Boundary rules for sim code: headless Babylon only (no rendering) and nothing
 * that reads wall-clock time, unseeded randomness or frame timing.
 *
 * @param {string[]} files globs, relative to the package, that hold sim code
 * @returns {import("eslint").Linter.Config}
 */
export function simBoundary(files) {
  return {
    name: "g/sim-boundary",
    files,
    rules: {
      // Repeats the game-package group: a later no-restricted-imports entry replaces earlier options.
      "no-restricted-imports": [
        "error",
        { patterns: [gamePackages, renderingPackages, renderingDeepImports, renderingNames, viewImports] },
      ],
      "no-restricted-properties": [
        "error",
        { object: "Math", property: "random", message: `${nondeterministic} use the seeded RNG passed into the sim.` },
        { object: "Date", property: "now", message: `${nondeterministic} advance time by fixed ticks, not the wall clock.` },
        { object: "performance", property: "now", message: `${nondeterministic} advance time by fixed ticks, not the wall clock.` },
        { object: "crypto", property: "getRandomValues", message: `${nondeterministic} use the seeded RNG passed into the sim.` },
        { object: "crypto", property: "randomUUID", message: `${nondeterministic} derive ids from the seeded RNG or a counter.` },
      ],
      "no-restricted-globals": [
        "error",
        ...["setTimeout", "setInterval", "requestAnimationFrame"].map((name) => ({
          name,
          message: `${nondeterministic} schedule work in sim ticks, not real time.`,
        })),
      ],
      "no-restricted-syntax": [
        "error",
        {
          selector: "NewExpression[callee.name='Date'][arguments.length=0]",
          message: `${nondeterministic} new Date() reads the wall clock.`,
        },
      ],
    },
  };
}

/**
 * Base flat config for every workspace package. Includes the boundary rules:
 * sim rules on src/sim/**, and no imports between games anywhere.
 *
 * @param {...import("eslint").Linter.Config} extra configs appended after the base
 */
export function defineEslintConfig(...extra) {
  return defineConfig(
    { ignores: ["dist/**", "coverage/**"] },
    js.configs.recommended,
    tseslint.configs.recommended,
    {
      name: "g/package-boundary",
      languageOptions: { globals: { ...globals.es2022 } },
      plugins: { g: { rules: { "no-package-escape": noPackageEscape } } },
      rules: {
        "g/no-package-escape": "error",
        "no-restricted-imports": ["error", { patterns: [gamePackages] }],
      },
    },
    simBoundary(SIM_FILES),
    ...extra,
  );
}
