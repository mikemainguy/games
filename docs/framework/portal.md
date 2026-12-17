# Portal (apps/portal)

The launcher is a single static page of game cards. Every game is served from it at `/games/<slug>/`, and the whole site is one assets-only Cloudflare Worker (dec-qakw8pj, dec-c5b23ar, dec in Vrek on Workers). See [deploy.md](deploy.md).

## How a game gets on it

1. The game has a valid `game.json` (below). An invalid one fails the build and lists every problem.
2. The game is a dependency of `@app/portal` (`"@game/<slug>": "workspace:*"` in `apps/portal/package.json`). That's how Turbo knows to build the game first. `pnpm new-game` adds it.
3. Its Vite config is `defineGameViteConfig(game)`, so it builds for `/games/<slug>/`.
4. Set `"status": "live"` and a `"released"` date to show it in production. A date still to come schedules the release: the game stays off production, shown on the preview with a "scheduled" badge, until just after midnight Eastern time on that day, when a daily CI run rebuilds and deploys production (iss-fhqvpn0, dec-a0cj5y2; scheduled runs can start up to about an hour late). Drafts, including the template, appear only in non-production builds, with a draft badge. To play a draft on a phone, open the unlisted preview: every deploy from main also publishes the portal with drafts to the Worker `<name>-preview` on workers.dev, marked noindex (dec-amwb649). Anyone with the link can open it.

## game.json

| Field | Rule |
|---|---|
| `slug` | Lowercase letters, digits, single hyphens. Must equal the folder name under `games/`. |
| `title`, `description`, `controls` | Non-empty text. Escaped on the page. |
| `status` | `"draft"` or `"live"`. Templates are always drafts. |
| `released` | `"YYYY-MM-DD"`, or `null` while a draft. A live game needs one. A future date schedules the release (Eastern time). |
| `platforms` | Any of `"desktop"`, `"mobile"`, `"xr"`; at least one. |
| `color` | `#rrggbb`: the card's accent and generated title card. |
| `vrekIssue` | The Vrek issue the game was built under. The card's history link searches commits for it. |

**Thumbnail:** optional `thumbnail.png` in the game folder, at most 100 KB. It's committed, as a thumbnail-only exception to assets-in-R2. Without one, the card shows a generated title card.

## Each card

The card shows the title (linking to the game), description, platforms, release date and controls. It also has "How it was made" links: the game's `SPEC.md`, its source folder, and the commits that cite its Vrek issue (gol-w7gjc1s).

## Search and link previews (iss-dkfv6sw)

The build generates what search engines and link previews read, from `game.json` and `SPEC.md`, so a new game needs nothing extra. It's all in `src/seo.ts`; the plan behind it is iss-b1wxzpx.

- **Each game has an about page** at `/games/<slug>/about/`. It has the description, the `## Pitch` section of the game's `SPEC.md`, how to play, its platforms, how it was made, and a Play link. The game itself is a canvas with almost no text, so this is the page search can rank. Launcher cards link to it ("More about …").
- **Head tags:** the launcher, each about page and each game's own `index.html` (patched as it's copied) get:
  - a descriptive title and a meta description;
  - a canonical URL on the site's lasting address;
  - Open Graph and Twitter tags, using `thumbnail.png` as a large preview image when a game has one;
  - the icon `/favicon.svg`.
  
  A game's own `<title>` is replaced. Keep a `<head>` in its `index.html`.
- **A preview clip** (iss-ee78q65, dec-dq1s22q), if the game has one. It loops silently at the top of the about page, with the thumbnail shown until it plays.
  - **Format:** 3–6 seconds, 640×360, H.264, at most about 400 KB.
  - **Where it goes:** `preview.mp4` (or `preview.webm`) in the game's `assets/`, uploaded with `pnpm assets:sync <slug>`. The portal finds its key in `assets.manifest.json`.
  - **Recording one:** record the game's canvas with `MediaRecorder` (`canvas.captureStream`), so the HUD isn't in it. Chrome writes a *fragmented* MP4, which players treat as ending after its first fragment (about 3.4 s), so it must be rewritten as an ordinary progressive MP4 before syncing. That step needs ffmpeg (`ffmpeg -i in.mp4 -c copy -movflags +faststart out.mp4`) or an equivalent remux.
  - **Games don't download it:** they load assets by name, so the clip is only fetched by the about page. Never call `preload()` with no names in a game that has one.
- **Structured data:** about pages carry schema.org `VideoGame` JSON-LD. The launcher carries `WebSite` and an `ItemList` of the games.
- **`sitemap.xml`** lists the launcher, each live game's about and play pages, and the extras; drafts are never in it. **`robots.txt`** allows everything and names the sitemap.
- **The lasting address** is `https://games.aardvark.guru`, set in `cli.ts`; `PORTAL_SITE_URL` overrides it. Canonicals point there even when the same build is served from a workers.dev address, so search engines index the domain rather than a duplicate. The preview build uses the same address, but its pages are served `noindex`.
- **CI's smoke test** looks for `<h1>Games</h1>` on the launcher, so renaming the site (`name` in `cli.ts`) means updating `.github/workflows/ci.yml` too.

## Other apps on the site

**Caching.** The build also writes `_headers` (`renderHeaders` in `assemble.ts`), which Cloudflare applies to static files. Every built app's `assets/` (each game's, and each extra's) is content-hashed by Vite, so it is sent `Cache-Control: public, max-age=31536000, immutable` instead of Cloudflare's default `public, max-age=0, must-revalidate`, which made browsers re-check hundreds of chunks on every load. HTML keeps the default, so a deploy shows at once. Anything new outside `assets/` must not be given a long cache unless its name is hashed. The R2 files under `/assets/` are the Worker's, with their own immutable header ([assets.md](assets.md)).

`cli.ts` passes `extras`: built apps copied from their `dist/` to `/<path>/` and linked in the footer. Today there are two: the material gallery (`apps/gallery`), at `/materials/`, and the model viewer (`apps/models`), at `/models/`. Each extra must be a dependency of `@app/portal`, so Turbo builds it first; a missing build fails the portal build.

## Building

```sh
pnpm turbo run build --filter @app/portal       # builds the games, then the portal, into apps/portal/dist
PORTAL_ENV=production pnpm --filter @app/portal build   # live games only (games must already be built)
```

The portal's code is small, pure modules: `catalog.ts` (find and validate games), `page.ts` (HTML), `assemble.ts` (copy builds, write the page) and `cli.ts`.
