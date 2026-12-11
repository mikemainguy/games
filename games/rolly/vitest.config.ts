import { defineVitestConfig } from "@g/config/vitest";

export default defineVitestConfig({
  test: {
    // main.ts is browser wiring only (DOM, real Engine); everything it calls is tested.
    coverage: { exclude: ["src/view/main.ts"] },
  },
});
