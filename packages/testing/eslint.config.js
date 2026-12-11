import { defineEslintConfig, simBoundary } from "@g/config/eslint";

// Test helpers stay headless like the sims they drive: no rendering.
export default defineEslintConfig(simBoundary(["src/**"]));
