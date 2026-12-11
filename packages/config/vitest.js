import { defineConfig, mergeConfig } from "vitest/config";

/** Coverage floor for sim code and framework packages (goal gol-8g8pce8). */
export const COVERAGE_THRESHOLD = 90;

/**
 * Headless Vitest preset: node environment, v8 coverage over src/ with a 90% floor.
 *
 * @param {import("vitest/config").ViteUserConfig} [overrides]
 */
export function defineVitestConfig(overrides = {}) {
  const base = defineConfig({
    test: {
      environment: "node",
      include: ["test/**/*.test.ts", "src/**/*.test.ts"],
      coverage: {
        provider: "v8",
        include: ["src/**"],
        reporter: ["text", "json-summary"],
        thresholds: {
          lines: COVERAGE_THRESHOLD,
          functions: COVERAGE_THRESHOLD,
          branches: COVERAGE_THRESHOLD,
          statements: COVERAGE_THRESHOLD,
        },
      },
    },
  });
  return mergeConfig(base, overrides);
}
