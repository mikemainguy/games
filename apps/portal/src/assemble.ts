import { cpSync, existsSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { CatalogError, type Game, loadCatalog } from "./catalog.ts";
import { type ExtraSite, renderLauncher } from "./page.ts";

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
 * Builds the portal site: copies each game's built dist/ to /games/<slug>/,
 * adds its thumbnail, copies each extra app's dist/ to /<path>/, and writes the launcher page. Games must already be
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
  return games;
}
