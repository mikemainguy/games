import { defineVitestConfig } from "@g/config/vitest";

export default defineVitestConfig({
  // sound.ts is browser wiring only (Web Audio); what it calls is tested.
  test: { coverage: { exclude: ["src/sound.ts"] } },
});
