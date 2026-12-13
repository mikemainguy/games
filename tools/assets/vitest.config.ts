import { defineVitestConfig } from "@g/config/vitest";

export default defineVitestConfig({
  test: {
    // cli.ts is the command-line wrapper; the work it calls is tested.
    coverage: { exclude: ["src/cli.ts"] },
  },
});
