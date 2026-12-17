import { defineVitestConfig } from "@g/config/vitest";

export default defineVitestConfig({
  test: {
    // Scripted elves play whole rooms through the physics: seconds here, far longer on a busy CI runner.
    testTimeout: 60_000,
    // main.ts is browser wiring only (DOM, real Engine); everything it calls is tested.
    coverage: { exclude: ["src/view/main.ts"] },
  },
});
