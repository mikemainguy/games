import { defineConfig, mergeConfig } from "vite";

/**
 * Vite preset for games. The base path comes from GAME_BASE_PATH so one build
 * config serves both the game's own subdomain ("/") and the portal
 * ("/games/<slug>/"), per dec-ych9z9b.
 *
 * @param {import("vite").UserConfig} [overrides]
 */
export function defineGameViteConfig(overrides = {}) {
  const base = defineConfig({
    base: process.env.GAME_BASE_PATH ?? "/",
    build: {
      target: "es2022",
      sourcemap: true,
    },
  });
  return mergeConfig(base, overrides);
}
