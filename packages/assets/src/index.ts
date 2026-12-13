import { type AssetContainer, LoadAssetContainerAsync, type Scene } from "@babylonjs/core";

/** One entry of a game's committed assets.manifest.json (written by `pnpm assets:sync`, tools/assets). */
export interface AssetEntry {
  name: string;
  /** `sha256/<hex>.<ext>`: served at /assets/<key> by the portal Worker, and in dev by the game's Vite config. */
  key: string;
  bytes: number;
  type: string;
  source: string;
  license: string;
}

export interface AssetManifest {
  assets: AssetEntry[];
}

export interface Assets {
  /** Whether the manifest lists this asset. */
  has(name: string): boolean;
  /** Its URL: content-hashed, so it's cached for good. Throws for a name the manifest doesn't list. */
  url(name: string): string;
  /** Its size in bytes, for progress. */
  bytes(name: string): number;
  /** Fetches these (default: every asset) into the browser's cache, reporting 0–1 as they arrive. */
  preload(names?: string[], options?: { onProgress?: (fraction: number) => void }): Promise<void>;
}

export interface AssetsOptions {
  /** Where the assets are served from; the site root's /assets/ by default (the same in dev, preview and on Cloudflare). */
  base?: string;
  /** For tests. */
  fetch?: (url: string) => Promise<{ ok: boolean; status: number; arrayBuffer(): Promise<ArrayBuffer> }>;
}

/** A game's assets by name, from its manifest: `const assets = createAssets(manifest)` with `import manifest from "../assets.manifest.json"`. */
export function createAssets(manifest: AssetManifest, { base = "/assets/", fetch: get = (u) => fetch(u) }: AssetsOptions = {}): Assets {
  const byName = new Map(manifest.assets.map((f) => [f.name, f]));
  const entry = (name: string) => {
    const e = byName.get(name);
    if (!e) throw new Error(`No asset "${name}" in assets.manifest.json: add it to the game's assets/ and run pnpm assets:sync`);
    return e;
  };
  const assets: Assets = {
    has: (name) => byName.has(name),
    url: (name) => `${base}${entry(name).key}`,
    bytes: (name) => entry(name).bytes,
    async preload(names = [...byName.keys()], { onProgress } = {}) {
      const total = names.reduce((sum, n) => sum + assets.bytes(n), 0) || 1;
      let done = 0;
      onProgress?.(0);
      await Promise.all(
        names.map(async (n) => {
          const res = await get(assets.url(n));
          if (!res.ok) throw new Error(`Asset "${n}" failed to load: ${res.status}`);
          await res.arrayBuffer();
          done += assets.bytes(n);
          onProgress?.(Math.min(1, done / total));
        }),
      );
    },
  };
  return assets;
}

type Loader = (url: string, scene: Scene, options: { pluginExtension: string }) => Promise<AssetContainer>;

/**
 * Loads a GLB asset into an AssetContainer, not yet in the scene. The glTF loader is imported on first use, so a
 * game that never loads a mesh doesn't carry it.
 */
export async function loadMesh(scene: Scene, assets: Assets, name: string, load: Loader = LoadAssetContainerAsync): Promise<AssetContainer> {
  const url = assets.url(name);
  await import("@babylonjs/loaders/glTF");
  return load(url, scene, { pluginExtension: name.toLowerCase().endsWith(".gltf") ? ".gltf" : ".glb" });
}

/** Like `loadMesh`, but undefined (with a warning) when it isn't listed or doesn't load: for models a game can draw without. */
export async function tryLoadMesh(scene: Scene, assets: Assets, name: string, load?: Loader): Promise<AssetContainer | undefined> {
  if (!assets.has(name)) return undefined;
  try {
    return await loadMesh(scene, assets, name, load);
  } catch (e) {
    console.warn(`[assets] ${name} didn't load; drawing without it`, e);
    return undefined;
  }
}
