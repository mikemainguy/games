import { defineVitestConfig } from "@g/config/vitest";

export default defineVitestConfig({
  test: {
    // main.ts, loadModels.ts and babylonAudio.ts are browser wiring only (DOM, real Engine, Web Audio, network); everything they call is tested.
    coverage: { exclude: ["src/view/main.ts", "src/view/loadModels.ts", "src/view/devMap.ts", "src/audio/babylonAudio.ts"] },
    // Tests play whole days through the physics and render hundreds of headless frames: fast locally, but CI runs
    // every package's tests at once on a few cores. The view smoke test, 1.5 s here, took 40-60 s each there
    // (60.3 s timed out on 2026-12-14), so this leaves room.
    testTimeout: 180_000,
  },
});
