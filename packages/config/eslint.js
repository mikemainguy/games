import js from "@eslint/js";
import { defineConfig } from "eslint/config";
import globals from "globals";
import tseslint from "typescript-eslint";

/**
 * Base flat config for every workspace package.
 * Boundary rules (no Babylon in sim, no cross-game imports) are added by iss-b9e9bx7.
 *
 * @param {...import("eslint").Linter.Config} extra configs appended after the base
 */
export function defineEslintConfig(...extra) {
  return defineConfig(
    { ignores: ["dist/**", "coverage/**"] },
    js.configs.recommended,
    tseslint.configs.recommended,
    { languageOptions: { globals: { ...globals.es2022 } } },
    ...extra,
  );
}
