import { defineVitestConfig } from "@g/config/vitest";

export default defineVitestConfig({
  test: {
    // Tests generate every preset's textures (small, but CPU-bound): well under a second
    // each locally, but CI's runners are many times slower than Vitest's 5 s default.
    testTimeout: 60_000,
  },
});
