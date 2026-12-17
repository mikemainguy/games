import type { Game } from "./catalog.ts";
import { escapeHtml } from "./html.ts";
import { type Preview, type Site, aboutPath, headTags, jsonLd, playPath, thumbnailPath, videoGame } from "./seo.ts";

export { escapeHtml };

export interface PageOptions {
  /** Public GitHub repo, for the "How it was made" links (gol-w7gjc1s). */
  repoUrl: string;
  /** Linked from the footer. */
  extras?: readonly ExtraSite[];
  /** The site's lasting address and name, for canonical URLs and titles. */
  site: Site;
}

/** A built app served at /<path>/ next to the games, such as the material gallery. */
export interface ExtraSite {
  /** Repo-relative folder whose dist/ is served, e.g. "apps/gallery". */
  dir: string;
  /** URL path segment, e.g. "materials". */
  path: string;
  title: string;
}


/** Links to how a game was made: its spec, its source, and the commits that cite its Vrek issue. */
export function madeLinks(game: Game, repoUrl: string): { label: string; href: string }[] {
  const repoPath = repoUrl.replace(/^https:\/\/github\.com\//, "");
  return [
    { label: "Spec", href: `${repoUrl}/blob/main/${game.dir}/SPEC.md` },
    { label: "Source", href: `${repoUrl}/tree/main/${game.dir}` },
    {
      label: `History (${game.vrekIssue})`,
      href: `https://github.com/search?q=${encodeURIComponent(`repo:${repoPath} ${game.vrekIssue}`)}&type=commits`,
    },
  ];
}

/** A game's picture: its thumbnail, or a title card in its colour. */
function art(game: Game, lazy = true): string {
  return game.hasThumbnail
    ? `<img src="${playPath(game)}thumbnail.png" alt="${escapeHtml(game.title)}"${lazy ? ' loading="lazy"' : ""}>`
    : `<span class="title-card" aria-hidden="true">${escapeHtml(game.title)}</span>`;
}

/** The preview clip, looping silently like a GIF, with the thumbnail shown until it plays (dec-dq1s22q). */
function clip(game: Game, preview: Preview): string {
  const poster = game.hasThumbnail ? ` poster="${playPath(game)}thumbnail.png"` : "";
  return `<video autoplay muted loop playsinline preload="auto"${poster} aria-label="${escapeHtml(game.title)} being played"><source src="${escapeHtml(preview.src)}" type="${escapeHtml(preview.type)}"></video>`;
}

function badgesOf(game: Game): string {
  return [
    ...(game.status === "draft" ? ['<span class="badge draft">draft</span>'] : []),
    ...(game.scheduled ? ['<span class="badge draft scheduled">scheduled</span>'] : []),
    ...game.platforms.map((p) => `<span class="badge">${p}</span>`),
  ].join("");
}

function card(game: Game, repoUrl: string): string {
  const e = escapeHtml;
  const href = playPath(game);
  const badges = badgesOf(game);
  const links = madeLinks(game, repoUrl)
    .map((l) => `<a href="${e(l.href)}">${e(l.label)}</a>`)
    .join(" · ");
  return `<li class="game" style="--accent: ${game.color}">
  <a class="play" href="${href}">${art(game)}<h2>${e(game.title)}</h2></a>
  <p>${e(game.description)} <a href="${aboutPath(game)}">More about ${e(game.title)}</a></p>
  <p class="meta">${badges}${game.released ? `<time datetime="${game.released}">${game.released}</time>` : ""}</p>
  <p class="controls">${e(game.controls)}</p>
  <p class="made">How it was made: ${links}</p>
</li>`;
}

const STYLE = `
:root { color-scheme: dark; --bg: #0f1219; --fg: #e8ecf4; --muted: #9aa4b8; font-family: system-ui, sans-serif; }
body { margin: 0; background: var(--bg); color: var(--fg); }
header, main, footer { max-width: 1100px; margin: 0 auto; padding: 1.5rem; }
h1 { margin: 0 0 .25rem; } header p, footer, .meta, .controls, .made { color: var(--muted); }
a { color: inherit; }
ul.games { list-style: none; padding: 0; display: grid; gap: 1.25rem; grid-template-columns: repeat(auto-fill, minmax(280px, 1fr)); }
.game { background: #171b26; border-radius: 12px; overflow: hidden; border-top: 4px solid var(--accent); padding-bottom: .75rem; }
.game > * { margin-left: 1rem; margin-right: 1rem; }
.game .play { display: block; margin: 0; text-decoration: none; }
.game img, .title-card, .about video { display: grid; place-items: center; width: 100%; aspect-ratio: 16 / 9; object-fit: cover; }
.title-card { background: linear-gradient(135deg, var(--accent), #171b26); font: 700 1.6rem system-ui, sans-serif; text-align: center; padding: 1rem; box-sizing: border-box; }
.game h2 { margin: .75rem 1rem .25rem; }
.badge { display: inline-block; border: 1px solid var(--muted); border-radius: 999px; padding: 0 .5rem; margin-right: .35rem; font-size: .8rem; }
.badge.draft { border-color: #e8b44a; color: #e8b44a; }
.made { font-size: .85rem; }
.about-page header, .about-page main, .about-page footer { max-width: 760px; }
.about .art { display: block; text-decoration: none; border-radius: 12px; overflow: hidden; border-top: 4px solid var(--accent); }
.about p { line-height: 1.6; }
.button { display: inline-block; background: var(--accent); color: #0f1219; font-weight: 700; text-decoration: none; padding: .6rem 1.4rem; border-radius: 999px; }
`;

const DESCRIPTION = "Small, free, original browser games, a new one every week. Play in your browser, no download. Built in the open with Babylon.js and Rapier physics.";

function footer(repoUrl: string, extras: readonly ExtraSite[]): string {
  const tools = extras.length
    ? `\n<p>Also here: ${extras.map((e) => `<a href="/${escapeHtml(e.path)}/">${escapeHtml(e.title)}</a>`).join(", ")}.</p>`
    : "";
  return `<footer>
<p>Everything here is built in the open: <a href="${escapeHtml(repoUrl)}">source</a> and the
<a href="${escapeHtml(repoUrl)}/tree/main/docs/vrek">plans, principles and decisions</a> behind it.</p>${tools}
</footer>`;
}

/** The launcher page: every game as a card, newest first. Static HTML, no scripts. */
export function renderLauncher(games: readonly Game[], { repoUrl, extras = [], site }: PageOptions): string {
  const title = `${site.name}: small free browser games, one a week`;
  const data = {
    "@context": "https://schema.org",
    "@graph": [
      { "@type": "WebSite", name: site.name, url: `${site.url}/`, description: DESCRIPTION },
      {
        "@type": "ItemList",
        itemListElement: games.map((g, i) => ({ "@type": "ListItem", position: i + 1, url: site.url + aboutPath(g), name: g.title })),
      },
    ],
  };
  const list = games.length
    ? `<ul class="games">\n${games.map((g) => card(g, repoUrl)).join("\n")}\n</ul>`
    : '<p class="empty">No games yet. The first one is on its way.</p>';
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(title)}</title>
${headTags({ site, title, description: DESCRIPTION, path: "/" })}
${jsonLd(data)}
<style>${STYLE}</style>
</head>
<body>
<header>
<h1>${escapeHtml(site.name)}</h1>
<p>Small original browser games, one a week, built with Babylon.js and rapierphysicsplugin.</p>
</header>
<main>
${list}
</main>
${footer(repoUrl, extras)}
</body>
</html>
`;
}

/**
 * A game's readable page, at /games/<slug>/about/: what it is (its description and SPEC.md's pitch), how to play,
 * where it runs, how it was made, and a Play link, with VideoGame structured data. The game itself is a canvas with
 * almost no text, so this is the page search can rank.
 */
export function renderAbout(
  game: Game,
  { repoUrl, extras = [], site, pitch = [], preview }: PageOptions & { pitch?: readonly string[]; preview?: Preview },
): string {
  const e = escapeHtml;
  const title = `${game.title}: a free browser game | ${site.name}`;
  const links = madeLinks(game, repoUrl)
    .map((l) => `<a href="${e(l.href)}">${e(l.label)}</a>`)
    .join(" · ");
  const platforms = game.platforms.map((p) => ({ desktop: "a computer", mobile: "a phone", xr: "a VR or AR headset" })[p]).join(", ");
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${e(title)}</title>
${headTags({ site, title, description: game.description, path: aboutPath(game), image: thumbnailPath(game), type: "article" })}
${jsonLd(videoGame(game, site))}
<style>${STYLE}</style>
</head>
<body class="about-page" style="--accent: ${game.color}">
<header>
<p><a href="/">← All ${e(site.name.toLowerCase())}</a></p>
</header>
<main class="about">
<a class="art play" href="${playPath(game)}">${preview ? clip(game, preview) : art(game, false)}</a>
<h1>${e(game.title)}</h1>
<p>${e(game.description)}</p>
<p><a class="button" href="${playPath(game)}">Play ${e(game.title)}</a></p>
<p class="meta">${badgesOf(game)}${game.released ? `Released <time datetime="${game.released}">${game.released}</time>` : ""}</p>
${pitch.length ? `<h2>About the game</h2>\n${pitch.map((p) => `<p>${e(p)}</p>`).join("\n")}\n` : ""}<h2>How to play</h2>
<p>Free, in your browser, with nothing to install. Plays on ${platforms}.</p>
<p>${e(game.controls.replace(/\.$/, ""))}.</p>
<h2>How it was made</h2>
<p>Built with Babylon.js and Rapier physics, in the open: ${links}.</p>
</main>
${footer(repoUrl, extras)}
</body>
</html>
`;
}
