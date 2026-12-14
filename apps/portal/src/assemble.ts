import { cpSync, existsSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { CatalogError, type Game, loadCatalog } from "./catalog.ts";
import { type ExtraSite, renderLauncher } from "./page.ts";
import { IMMUTABLE } from "./worker.ts";

export interface AssembleOptions {
  /** Repo root, holding games/ and templates/. */
  root: string;
  /** Where the site goes; emptied first. */
  outDir: string;
  /** Production leaves drafts (and the template) out; every other build shows them. */
  includeDrafts: boolean;
  repoUrl: string;
  /** Other built apps served alongside the games, such as the material gallery at /materials/. */
  extras?: readonly ExtraSite[];
}

/**
 * The site's `_headers` (Workers static assets read it from the root of `assets.directory`). Cloudflare's default
 * for a static file is `public, max-age=0, must-revalidate`: every load re-checks every file. Vite names each file
 * under a build's assets/ by its content's hash, so those may be kept for good, like the R2 files the Worker serves
 * (its own headers: `_headers` doesn't touch Worker responses). `! Cache-Control` drops the default first, since
 * rules merge rather than replace. HTML and everything else keep the default, so a deploy shows at once.
 */
export function renderHeaders(extras: readonly ExtraSite[] = []): string {
  const rule = (path: string) => `${path}\n  ! Cache-Control\n  Cache-Control: ${IMMUTABLE}\n`;
  return ["# Written by apps/portal/src/assemble.ts: content-hashed build files are cached for a year.\n", rule("/games/:slug/assets/*"), ...extras.map((e) => rule(`/${e.path}/assets/*`))].join("\n");
}

/**
 * Builds the portal site: copies each game's built dist/ to /games/<slug>/,
 * adds its thumbnail, copies each extra app's dist/ to /<path>/, and writes the launcher page and `_headers`. Games must already be
 * built (Turbo builds them first, as dependencies of @app/portal).
 */
export function assemblePortal({ root, outDir, includeDrafts, repoUrl, extras = [] }: AssembleOptions): Game[] {
  const games = loadCatalog(root, { includeDrafts });
  const missing = [...games, ...extras]
    .map((g) => g.dir)
    .filter((dir) => !existsSync(join(root, dir, "dist", "index.html")));
  if (missing.length > 0) {
    throw new CatalogError(
      `not built yet: ${missing.join(", ")}. Run the portal build through Turbo ` +
        "(pnpm turbo run build --filter @app/portal), and check each is a dependency of @app/portal.",
    );
  }

  rmSync(outDir, { recursive: true, force: true });
  mkdirSync(outDir, { recursive: true });
  for (const game of games) {
    const target = join(outDir, "games", game.slug);
    cpSync(join(root, game.dir, "dist"), target, { recursive: true });
    if (game.hasThumbnail) cpSync(join(root, game.dir, "thumbnail.png"), join(target, "thumbnail.png"));
  }
  for (const extra of extras) cpSync(join(root, extra.dir, "dist"), join(outDir, extra.path), { recursive: true });
  writeFileSync(join(outDir, "index.html"), renderLauncher(games, { repoUrl, extras }));
  writeFileSync(join(outDir, "_headers"), renderHeaders(extras));
  return games;
}
