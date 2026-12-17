import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { CatalogError, type Game, loadCatalog } from "./catalog.ts";
import { type ExtraSite, renderAbout, renderLauncher } from "./page.ts";
import { FAVICON_SVG, type Site, pitchOf, previewOf, renderRobots, renderSitemap, withGameHead } from "./seo.ts";
import { IMMUTABLE } from "./worker.ts";

export interface AssembleOptions {
  /** Repo root, holding games/ and templates/. */
  root: string;
  /** Where the site goes; emptied first. */
  outDir: string;
  /** Production leaves drafts (and the template) out; every other build shows them. */
  includeDrafts: boolean;
  /** The release day (YYYY-MM-DD, Eastern): games dated later stay out of production. Defaults to today. */
  today?: string;
  repoUrl: string;
  /** Other built apps served alongside the games, such as the material gallery at /materials/. */
  extras?: readonly ExtraSite[];
  /** The site's lasting address and name: canonical URLs, the sitemap and titles (iss-dkfv6sw). */
  site: Site;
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
 * adds its thumbnail, its head tags (title, description, canonical, social tags) and its readable page at
 * /games/<slug>/about/, copies each extra app's dist/ to /<path>/, and writes the launcher page, `_headers`, the
 * sitemap, robots.txt and the icon. Games must already be
 * built (Turbo builds them first, as dependencies of @app/portal).
 */
export function assemblePortal({ root, outDir, includeDrafts, today, repoUrl, extras = [], site }: AssembleOptions): Game[] {
  const games = loadCatalog(root, { includeDrafts, today });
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
    const page = join(target, "index.html");
    writeFileSync(page, withGameHead(readFileSync(page, "utf8"), game, site));
    const spec = join(root, game.dir, "SPEC.md");
    const pitch = existsSync(spec) ? pitchOf(readFileSync(spec, "utf8")) : [];
    const manifest = join(root, game.dir, "assets.manifest.json");
    const preview = existsSync(manifest) ? previewOf(JSON.parse(readFileSync(manifest, "utf8"))) : undefined;
    mkdirSync(join(target, "about"), { recursive: true });
    writeFileSync(join(target, "about", "index.html"), renderAbout(game, { repoUrl, extras, site, pitch, preview }));
  }
  for (const extra of extras) cpSync(join(root, extra.dir, "dist"), join(outDir, extra.path), { recursive: true });
  writeFileSync(join(outDir, "index.html"), renderLauncher(games, { repoUrl, extras, site }));
  writeFileSync(join(outDir, "_headers"), renderHeaders(extras));
  writeFileSync(join(outDir, "sitemap.xml"), renderSitemap(site, games, extras.map((x) => `/${x.path}/`)));
  writeFileSync(join(outDir, "robots.txt"), renderRobots(site));
  writeFileSync(join(outDir, "favicon.svg"), FAVICON_SVG);
  return games;
}
