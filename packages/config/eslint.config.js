import globals from "globals";
import { defineEslintConfig } from "./eslint.js";

export default defineEslintConfig({
  files: ["*.js", "rules/*.js"],
  languageOptions: { globals: { ...globals.node } },
});
