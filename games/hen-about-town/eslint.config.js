import { defineEslintConfig } from "@g/config/eslint";

// Sim rules (headless, deterministic, no view imports) apply to src/sim/** automatically.
export default defineEslintConfig();
