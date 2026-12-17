// What search engines and link previews read (iss-dkfv6sw, under the SEO plan iss-b1wxzpx): titles, descriptions,
// canonical URLs, social tags, structured data, the sitemap and robots.txt. All generated from game.json and
// SPEC.md at build time, so a new game is covered without writing anything by hand.
import type { Game } from "./catalog.ts";
import { escapeHtml as e } from "./html.ts";

/** Where the site is served for good, and what it's called. Canonical URLs and the sitemap use `url`. */
export interface Site {
  /** No trailing slash, e.g. https://games.aardvark.guru. */
  url: string;
  name: string;
}

/** The site's icon: a die-like game tile, so tabs and search results show something of the site's own. */
export const FAVICON_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
<rect x="4" y="4" width="56" height="56" rx="14" fill="#d9822b"/>
<circle cx="22" cy="22" r="6" fill="#0f1219"/><circle cx="42" cy="42" r="6" fill="#0f1219"/>
<circle cx="42" cy="22" r="6" fill="#fff7ec"/><circle cx="22" cy="42" r="6" fill="#fff7ec"/>
</svg>
`;

/** A game's looping preview clip, served from R2 (dec-dq1s22q). */
export interface Preview {
  /** Its URL, /assets/sha256/<hex>.<ext>. */
  src: string;
  type: string;
}

/** The names a game's preview clip may have in its assets.manifest.json, in order of preference. */
export const PREVIEW_NAMES = ["preview.mp4", "preview.webm"];

/** The game's preview clip, if its asset manifest lists one. */
export function previewOf(manifest: unknown): Preview | undefined {
  const assets = (manifest as { assets?: { name?: unknown; key?: unknown; type?: unknown }[] } | null)?.assets;
  if (!Array.isArray(assets)) return undefined;
  for (const name of PREVIEW_NAMES) {
    const entry = assets.find((a) => a.name === name);
    if (entry && typeof entry.key === "string" && typeof entry.type === "string") return { src: `/assets/${entry.key}`, type: entry.type };
  }
  return undefined;
}

/** A game's pages: its readable page, which search should land on, and the game itself. */
export const aboutPath = (game: Game) => `/games/${game.slug}/about/`;
export const playPath = (game: Game) => `/games/${game.slug}/`;

/** A page's head: description, canonical, Open Graph and Twitter tags (with an image if there is one), the icon. */
export function headTags({ site, title, description, path, image, type = "website" }: {
  site: Site;
  title: string;
  description: string;
  path: string;
  image?: string;
  type?: string;
}): string {
  const url = site.url + path;
  return [
    `<meta name="description" content="${e(description)}">`,
    `<link rel="canonical" href="${e(url)}">`,
    `<link rel="icon" href="/favicon.svg" type="image/svg+xml">`,
    `<meta property="og:site_name" content="${e(site.name)}">`,
    `<meta property="og:type" content="${e(type)}">`,
    `<meta property="og:title" content="${e(title)}">`,
    `<meta property="og:description" content="${e(description)}">`,
    `<meta property="og:url" content="${e(url)}">`,
    ...(image ? [`<meta property="og:image" content="${e(site.url + image)}">`] : []),
    `<meta name="twitter:card" content="${image ? "summary_large_image" : "summary"}">`,
  ].join("\n");
}

/** Structured data, safe inside a script element (`<` can't close it). */
export const jsonLd = (data: object): string =>
  `<script type="application/ld+json">${JSON.stringify(data).replace(/</g, "\\u003c")}</script>`;

/** schema.org VideoGame for a game's about page. */
export function videoGame(game: Game, site: Site): Record<string, unknown> {
  return {
    "@context": "https://schema.org",
    "@type": "VideoGame",
    name: game.title,
    description: game.description,
    url: site.url + aboutPath(game),
    gamePlatform: "Web browser",
    applicationCategory: "Game",
    operatingSystem: "Any",
    playMode: "SinglePlayer",
    isAccessibleForFree: true,
    inLanguage: "en",
    ...(game.released ? { datePublished: game.released } : {}),
    ...(game.hasThumbnail ? { image: `${site.url}${playPath(game)}thumbnail.png` } : {}),
    isPartOf: { "@type": "WebSite", name: site.name, url: `${site.url}/` },
  };
}

/** The `## Pitch` section of a SPEC.md as plain paragraphs (markdown emphasis and code marks dropped), or none. */
export function pitchOf(spec: string): string[] {
  const match = /^## Pitch[ \t]*\n([\s\S]*?)(?=^## |(?![\s\S]))/m.exec(spec);
  if (!match) return [];
  return match[1]!
    .split(/\n\s*\n/)
    .map((p) => p.replace(/\s+/g, " ").replace(/\*\*|__|`/g, "").replace(/\[([^\]]+)\]\([^)]*\)/g, "$1").trim())
    .filter((p) => p !== "" && !p.startsWith("-") && !p.startsWith("|"));
}

/**
 * A game's built index.html with its title, description, canonical, social tags and icon: what the game's own head
 * lacks. A page with no head is returned as it was.
 */
export function withGameHead(html: string, game: Game, site: Site): string {
  if (!html.includes("</head>")) return html;
  const title = `Play ${game.title}: a free browser game | ${site.name}`;
  const tags = headTags({ site, title, description: game.description, path: playPath(game), image: thumbnailPath(game) });
  const titled = /<title>[\s\S]*?<\/title>/.test(html)
    ? html.replace(/<title>[\s\S]*?<\/title>/, () => `<title>${e(title)}</title>`)
    : html.replace("</head>", () => `<title>${e(title)}</title>\n</head>`);
  return titled.replace("</head>", () => `${tags}\n</head>`);
}

export const thumbnailPath = (game: Game): string | undefined => (game.hasThumbnail ? `${playPath(game)}thumbnail.png` : undefined);

/** Every page worth indexing: the launcher, each live game's about and play pages, and the extras. */
export function renderSitemap(site: Site, games: readonly Game[], extraPaths: readonly string[] = []): string {
  const entry = (path: string, lastmod?: string | null) =>
    `  <url><loc>${e(site.url + path)}</loc>${lastmod ? `<lastmod>${lastmod}</lastmod>` : ""}</url>`;
  const live = games.filter((g) => g.status === "live" && !g.scheduled);
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    entry("/"),
    ...live.flatMap((g) => [entry(aboutPath(g), g.released), entry(playPath(g), g.released)]),
    ...extraPaths.map((p) => entry(p)),
    "</urlset>",
    "",
  ].join("\n");
}

/**
 * Everything may be crawled; the sitemap is named. Cloudflare's managed robots.txt, if it's on, adds its own lines
 * to this one.
 */
export const renderRobots = (site: Site): string => `User-agent: *\nAllow: /\n\nSitemap: ${site.url}/sitemap.xml\n`;
