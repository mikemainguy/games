import type { Linter } from "eslint";

/** Default location of sim code inside a game or template package. */
export declare const SIM_FILES: string[];

/** Sim boundary rules (headless Babylon only, no wall clock or unseeded randomness) for the given globs. */
export declare function simBoundary(files: string[]): Linter.Config;

/** Base config with package and sim boundaries; extra configs are appended last. */
export declare function defineEslintConfig(...extra: Linter.Config[]): Linter.Config[];
