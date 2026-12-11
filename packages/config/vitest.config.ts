import { defineVitestConfig } from "./vitest.js";

// This package has no src/: cover the preset files themselves.
export default defineVitestConfig({
  test: {
    coverage: {
      include: ["eslint.js", "vitest.js", "vite.js", "slug.js", "rules/*.js"],
    },
  },
});
