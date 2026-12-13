import { createReadStream, existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { defineConfig, mergeConfig } from "vite";
import { SLUG_PATTERN } from "./slug.js";

/** The R2 asset paths the portal Worker serves (apps/portal/src/worker.ts): `/assets/sha256/<hex>.<ext>`. */
const ASSET_URL = /^\/assets\/(sha256\/[0-9a-f]{64}\.[a-z0-9]{1,8})(?:\?.*)?$/;

/**
 * Where a hashed asset is on this machine, for dev and `vite preview` (iss-aqq2ez1): the game's own assets/
 * folder (the source `pnpm assets:sync` uploads), else the cache `pnpm assets:pull` fills. Undefined: not here.
 *
 * @param {string} root the game's folder
 * @param {string} key `sha256/<hex>.<ext>`
 * @returns {{ file: string, type: string } | undefined}
 */
export function localAsset(root, key) {
  const manifestPath = join(root, "assets.manifest.json");
  const entry = existsSync(manifestPath) ? JSON.parse(readFileSync(manifestPath, "utf8")).assets?.find((f) => f.key === key) : undefined;
  const type = entry?.type ?? "application/octet-stream";
  const source = entry && join(root, "assets", entry.name);
  if (source && existsSync(source)) return { file: source, type };
  const cached = join(root, ".asset-cache", key);
  return existsSync(cached) ? { file: cached, type } : undefined;
}

/**
 * Serves /assets/* in dev and preview the way the portal Worker does in production, from this machine.
 *
 * @returns {import("vite").Plugin}
 */
export function serveAssets() {
  let root = process.cwd();
  /** @type {import("vite").Connect.NextHandleFunction} */
  const handle = (req, res, next) => {
    const key = ASSET_URL.exec(req.url ?? "")?.[1];
    if (!key) return next();
    const found = localAsset(root, key);
    if (!found) {
      res.statusCode = 404;
      res.end("Not found: run pnpm assets:pull <slug>");
      return;
    }
    res.setHeader("Content-Type", found.type);
    res.setHeader("Cache-Control", "no-cache");
    createReadStream(found.file).pipe(res);
  };
  return {
    name: "g:serve-assets",
    configResolved(config) {
      root = config.root;
    },
    configureServer(server) {
      server.middlewares.use(handle);
    },
    configurePreviewServer(server) {
      server.middlewares.use(handle);
    },
  };
}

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
    plugins: [serveAssets()],
    build: {
      target: "es2022",
      sourcemap: true,
    },
  });
  return mergeConfig(base, overrides);
}
