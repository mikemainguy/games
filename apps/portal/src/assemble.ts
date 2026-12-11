import { cpSync, existsSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { CatalogError, type Game, loadCatalog } from "./catalog.ts";
import { renderLauncher } from "./page.ts";

export interface AssembleOptions {
  /** Repo root, holding games/ and templates/. */
  root: string;
  /** Where the site goes; emptied first. */
  outDir: string;
  /** Production leaves drafts (and the template) out; every other build shows them. */
  includeDrafts: boolean;
  repoUrl: string;
}

/**
 * Builds the portal site: copies each game's built dist/ to /games/<slug>/,
 * adds its thumbnail, and writes the launcher page. Games must already be
 * built (Turbo builds them first, as dependencies of @app/portal).
 */
export function assemblePortal({ root, outDir, includeDrafts, repoUrl }: AssembleOptions): Game[] {
  const games = loadCatalog(root, { includeDrafts });
  const missing = games.filter((g) => !existsSync(join(root, g.dir, "dist", "index.html")));
  if (missing.length > 0) {
    throw new CatalogError(
      `not built yet: ${missing.map((g) => g.dir).join(", ")}. Run the portal build through Turbo ` +
        "(pnpm turbo run build --filter @app/portal), and check each game is a dependency of @app/portal.",
    );
  }

  rmSync(outDir, { recursive: true, force: true });
  mkdirSync(outDir, { recursive: true });
  for (const game of games) {
    const target = join(outDir, "games", game.slug);
    cpSync(join(root, game.dir, "dist"), target, { recursive: true });
    if (game.hasThumbnail) cpSync(join(root, game.dir, "thumbnail.png"), join(target, "thumbnail.png"));
  }
  writeFileSync(join(outDir, "index.html"), renderLauncher(games, { repoUrl }));
  return games;
}
