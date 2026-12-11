import { afterEach, describe, expect, it, vi } from "vitest";
import { defineEslintConfig } from "../eslint.js";
import { defineGameViteConfig } from "../vite.js";
import { COVERAGE_THRESHOLD, defineVitestConfig } from "../vitest.js";

describe("defineVitestConfig", () => {
  it("runs headless in node with a 90% coverage floor", () => {
    const config = defineVitestConfig();
    expect(config.test?.environment).toBe("node");
    expect(COVERAGE_THRESHOLD).toBe(90);
    expect(config.test?.coverage).toMatchObject({
      provider: "v8",
      thresholds: { lines: 90, functions: 90, branches: 90, statements: 90 },
    });
  });

  it("merges overrides over the preset", () => {
    const config = defineVitestConfig({ test: { testTimeout: 1234 } });
    expect(config.test?.testTimeout).toBe(1234);
    expect(config.test?.environment).toBe("node");
  });
});

describe("defineGameViteConfig", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("defaults the base path to / for a game's own subdomain", () => {
    vi.stubEnv("GAME_BASE_PATH", undefined);
    expect(defineGameViteConfig().base).toBe("/");
  });

  it("takes the base path from GAME_BASE_PATH for the portal build", () => {
    vi.stubEnv("GAME_BASE_PATH", "/games/demo/");
    expect(defineGameViteConfig().base).toBe("/games/demo/");
  });

  it("merges overrides over the preset", () => {
    const config = defineGameViteConfig({ build: { sourcemap: false } });
    expect(config.build?.sourcemap).toBe(false);
    expect(config.build?.target).toBe("es2022");
  });
});

describe("defineEslintConfig", () => {
  it("returns a flat config with extra configs appended last", () => {
    const extra = { rules: { "no-console": "error" as const } };
    const configs = defineEslintConfig(extra);
    expect(configs.length).toBeGreaterThan(3);
    expect(configs.at(-1)).toEqual(extra);
  });
});
