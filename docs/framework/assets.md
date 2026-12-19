# Assets: binary files in R2

Meshes, textures, audio and video that the game loads don't go in git: they live in the Cloudflare R2 bucket `games-assets`, under content-hashed keys, and each game commits only its `assets.manifest.json` (dec-d1w07s3, dec-z2j927f, iss-aqq2ez1). Primitives and procedural materials need none of this.

## Source art is in git, not R2

What the game *loads* goes to R2. What it's *made from* is source code and is committed (pri-qvkqcvq, dec-7r8srs4):

| Folder | Holds | In git? |
|---|---|---|
| `games/<slug>/art/` | Original source art: `.blend` files, the textures and images they use (with relative paths, File › External Data › Make Paths Relative), reference sheets | Yes |
| `games/<slug>/assets/` | Exported runtime files (GLB, audio, video), synced to R2 | No (gitignored; the manifest is committed) |
| `media/` (repo root) | Licensed third-party sources, such as CGTrader packs | No: the repo is public, and they may not be redistributed |

Source art is kept in plain git, without LFS. `pnpm check` (`tools/assets/test/art.test.ts`) fails on any file under `games/*/art/` over 25 MB, and on Blender backups (`.blend1`…, which are also gitignored). If a source really must be bigger, that reopens Git LFS as a question for the user.

Once a `.blend` is committed it's the source. A script that generated its first version can stay as a record, but it isn't kept in step with hand edits.

## Adding an asset

1. Put the file in the game's `assets/` folder (`games/<slug>/assets/`, gitignored), e.g. `games/punch/assets/plush.glb`.
2. Run `pnpm assets:sync <slug>`. It hashes every file there (sha256) and rewrites `assets.manifest.json`.
3. The first time, it stops: fill in `source` (who made it, from what) and `license` for the new entry. It lists the files it didn't upload under `pending` in the manifest, so the next run uploads them. The repo and the site are public, so every asset says where it came from. **Never sync a file you may not redistribute.**
4. Run `pnpm assets:sync <slug>` again: it uploads new or changed files with `wrangler r2 object put --remote` (wrangler must be logged in to the account), and you commit the manifest.

`--all` re-uploads everything. Files removed from the folder leave the manifest; their R2 objects stay (garbage collection comes later).

## Using one

```ts
import { createAssets, loadMesh, tryLoadMesh } from "@g/assets";
import manifest from "../../assets.manifest.json";

const assets = createAssets(manifest);
const plush = await tryLoadMesh(scene, assets, "plush.glb"); // undefined if it's not listed or doesn't load
const rock = await loadMesh(scene, assets, "rock.glb"); // throws instead
assets.url("theme.ogg"); // /assets/sha256/<hex>.ogg, for Babylon's Sound, textures or <video>
await assets.preload(undefined, { onProgress: (f) => bar.style.width = `${f * 100}%` });
```

URLs are content-hashed, so a changed file gets a new URL and browsers keep old ones for a year.

## How it's served

- **Deployed:** the portal Worker (`apps/portal/src/worker.ts`) runs only for `/assets/*` (`run_worker_first`); every other path is still free static assets. It serves only `sha256/<64 hex>.<ext>` keys from the R2 binding `BUCKET`, with ranges (206, so video can seek), `If-None-Match` (304), the content type, an ETag and `Cache-Control: immutable`, through Cloudflare's cache. The deploy smoke test checks that an unknown key is 404.
- **Dev and `vite preview`:** every game's Vite config (`defineGameViteConfig`) serves `/assets/*` from the game's `assets/` folder, else from `games/<slug>/.asset-cache/`. On a machine without the source files, `pnpm assets:pull <slug>` fills that cache from R2. A cached file counts only if its content matches its hash: downloads go to a `.part` file and are checked before they take the name, and an empty or cut-off file (as a failed pull once left, which drew Hen About Town's cars as boxes) is fetched again, so rerunning the pull repairs the cache.
- **Tests** never touch the network: pass a manifest literal to `createAssets`, and a fake loader to `loadMesh`.

Not built yet: compression per media type (meshopt or Draco, KTX2, Opus), a size budget per game, sound and video helpers, and garbage collection.
