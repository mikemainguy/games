import { defineVitestConfig } from "@g/config/vitest";

export default defineVitestConfig({
  test: {
    // main.ts is browser wiring only (DOM, real Engine, file loading); everything it calls is tested.
    coverage: { exclude: ["src/main.ts"] },
  },
});
