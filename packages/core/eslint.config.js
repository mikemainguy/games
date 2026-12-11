import { defineEslintConfig, simBoundary } from "@g/config/eslint";

// All of core is sim code: no Babylon, no wall clock, no unseeded randomness.
export default defineEslintConfig(simBoundary(["src/**"]));
