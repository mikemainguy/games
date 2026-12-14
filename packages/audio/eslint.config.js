import { defineEslintConfig } from "@g/config/eslint";

// View-side package: it plays sound in the browser, so it never runs in sim code.
export default defineEslintConfig();
