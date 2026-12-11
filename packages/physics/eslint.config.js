import { defineEslintConfig, simBoundary } from "@g/config/eslint";

// All of physics is sim code: headless Babylon only, no wall clock, no unseeded randomness.
export default defineEslintConfig(simBoundary(["src/**"]));
