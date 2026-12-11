import { defineConfig, mergeConfig } from "vite";
import { SLUG_PATTERN } from "./slug.js";

export { SLUG_PATTERN };

/**
 * Vite preset for games. Every game is served by the portal at /games/<slug>/
 * (dec-qakw8pj), so its build uses that base path and its dist/ drops
 * straight into the portal.
 *
 * @param {{ slug: string }} game
 * @param {import("vite").UserConfig} [overrides]
 */
export function defineGameViteConfig({ slug }, overrides = {}) {
  if (!SLUG_PATTERN.test(slug)) throw new Error(`Invalid game slug "${slug}": use lowercase letters, digits and hyphens`);
  const base = defineConfig({
    base: `/games/${slug}/`,
    build: {
      target: "es2022",
      sourcemap: true,
    },
  });
  return mergeConfig(base, overrides);
}
