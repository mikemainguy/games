import js from "@eslint/js";
import { defineConfig } from "eslint/config";
import globals from "globals";
import tseslint from "typescript-eslint";
import { noPackageEscape } from "./rules/no-package-escape.js";

/** Default location of sim code inside a game or template package (dec-8ca6akc). */
export const SIM_FILES = ["src/sim/**"];

const gamePackages = {
  group: ["@game/*"],
  message: "Games are not importable. Move shared code into a framework package in packages/ (dec-2749wtf).",
};

const babylon = {
  group: ["@babylonjs/*", "babylonjs", "babylonjs-*"],
  message: "Sim code must not depend on Babylon: keep rendering in src/view (dec-8ca6akc).",
};

const nondeterministic = "Sim code must be deterministic (pri-t6n2ecr):";

/**
 * Boundary rules for sim code: no Babylon imports and nothing that reads
 * wall-clock time, unseeded randomness or frame timing.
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
      "no-restricted-imports": ["error", { patterns: [gamePackages, babylon] }],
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
