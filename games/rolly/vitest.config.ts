import { defineVitestConfig } from "@g/config/vitest";

export default defineVitestConfig({
  test: {
    // main.ts is browser wiring only (DOM, real Engine); everything it calls is tested.
    coverage: { exclude: ["src/view/main.ts"] },
    // Many tests build whole levels' rounded terrain and play them through the physics: under a
    // second each locally, but CI's runners are many times slower, past Vitest's 5 s default.
    testTimeout: 60_000,
  },
});
