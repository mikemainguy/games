import { defineVitestConfig } from "@g/config/vitest";

export default defineVitestConfig({
  test: {
    // main.ts, loadModels.ts and babylonAudio.ts are browser wiring only (DOM, real Engine, Web Audio, network); everything they call is tested.
    coverage: { exclude: ["src/view/main.ts", "src/view/loadModels.ts", "src/audio/babylonAudio.ts"] },
    // Tests play whole days through the physics: fast locally, but CI's runners are much slower than Vitest's 5 s default.
    testTimeout: 60_000,
  },
});
