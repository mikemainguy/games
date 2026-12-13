import { defineVitestConfig } from "@g/config/vitest";

export default defineVitestConfig({
  test: {
    // The main.ts files (and loadModels.ts) are browser wiring only (DOM, real Engine); everything it calls is tested.
    coverage: { exclude: ["src/view/main.ts", "src/view/loadModels.ts", "src/remember/main.ts"] },
    // Tests play whole days through the physics and build the view's materials: fast
    // locally, but CI's runners are many times slower than Vitest's 5 s default (as for Rolly and Teeter).
    testTimeout: 60_000,
  },
});
