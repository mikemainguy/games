import { defineEslintConfig } from "@g/config/eslint";

// View-side package: it loads files over the network, so it never runs in sim code.
export default defineEslintConfig();
