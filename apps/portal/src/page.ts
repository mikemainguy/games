import type { Game } from "./catalog.ts";

export interface PageOptions {
  /** Public GitHub repo, for the "How it was made" links (gol-w7gjc1s). */
  repoUrl: string;
  /** Linked from the footer. */
  extras?: readonly ExtraSite[];
}

/** A built app served at /<path>/ next to the games, such as the material gallery. */
export interface ExtraSite {
  /** Repo-relative folder whose dist/ is served, e.g. "apps/gallery". */
  dir: string;
  /** URL path segment, e.g. "materials". */
  path: string;
  title: string;
}

const ESCAPES: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
export const escapeHtml = (text: string): string => text.replace(/[&<>"']/g, (c) => ESCAPES[c]!);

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

function card(game: Game, repoUrl: string): string {
  const e = escapeHtml;
  const href = `/games/${game.slug}/`;
  const art = game.hasThumbnail
    ? `<img src="${href}thumbnail.png" alt="" loading="lazy">`
    : `<span class="title-card" aria-hidden="true">${e(game.title)}</span>`;
  const badges = [
    ...(game.status === "draft" ? ['<span class="badge draft">draft</span>'] : []),
    ...game.platforms.map((p) => `<span class="badge">${p}</span>`),
  ].join("");
  const links = madeLinks(game, repoUrl)
    .map((l) => `<a href="${e(l.href)}">${e(l.label)}</a>`)
    .join(" · ");
  return `<li class="game" style="--accent: ${game.color}">
  <a class="play" href="${href}">${art}<h2>${e(game.title)}</h2></a>
  <p>${e(game.description)}</p>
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
.game img, .title-card { display: grid; place-items: center; width: 100%; aspect-ratio: 16 / 9; object-fit: cover; }
.title-card { background: linear-gradient(135deg, var(--accent), #171b26); font: 700 1.6rem system-ui, sans-serif; text-align: center; padding: 1rem; box-sizing: border-box; }
.game h2 { margin: .75rem 1rem .25rem; }
.badge { display: inline-block; border: 1px solid var(--muted); border-radius: 999px; padding: 0 .5rem; margin-right: .35rem; font-size: .8rem; }
.badge.draft { border-color: #e8b44a; color: #e8b44a; }
.made { font-size: .85rem; }
`;

/** The launcher page: every game as a card, newest first. Static HTML, no scripts. */
export function renderLauncher(games: readonly Game[], { repoUrl, extras = [] }: PageOptions): string {
  const tools = extras.length
    ? `\n<p>Also here: ${extras.map((e) => `<a href="/${escapeHtml(e.path)}/">${escapeHtml(e.title)}</a>`).join(", ")}.</p>`
    : "";
  const list = games.length
    ? `<ul class="games">\n${games.map((g) => card(g, repoUrl)).join("\n")}\n</ul>`
    : '<p class="empty">No games yet. The first one is on its way.</p>';
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Games</title>
<meta name="description" content="Small original browser games, one a week, built with Babylon.js.">
<style>${STYLE}</style>
</head>
<body>
<header>
<h1>Games</h1>
<p>Small original browser games, one a week, built with Babylon.js and rapierphysicsplugin.</p>
</header>
<main>
${list}
</main>
<footer>
<p>Everything here is built in the open: <a href="${escapeHtml(repoUrl)}">source</a> and the
<a href="${escapeHtml(repoUrl)}/tree/main/docs/vrek">plans, principles and decisions</a> behind it.</p>${tools}
</footer>
</body>
</html>
`;
}
