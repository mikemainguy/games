# Assets: binary files in R2

Meshes, textures, audio and video don't go in git: they live in the Cloudflare R2 bucket `games-assets`, under content-hashed keys, and each game commits only its `assets.manifest.json` (dec-d1w07s3, dec-z2j927f, iss-aqq2ez1). Primitives and procedural materials need none of this.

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
