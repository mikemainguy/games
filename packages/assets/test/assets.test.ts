import { AssetContainer } from "@babylonjs/core";
import { createHeadlessScene } from "@g/testing";
import { describe, expect, it, vi } from "vitest";
import { createAssets, loadMesh, tryLoadMesh } from "../src/index";

const manifest = {
  assets: [
    { name: "plush.glb", key: `sha256/${"a".repeat(64)}.glb`, bytes: 300, type: "model/gltf-binary", source: "s", license: "l" },
    { name: "drop.ogg", key: `sha256/${"b".repeat(64)}.ogg`, bytes: 100, type: "audio/ogg", source: "s", license: "l" },
  ],
};
const ok = { ok: true, status: 200, arrayBuffer: async () => new ArrayBuffer(0) };

describe("a game's assets, by name", () => {
  it("knows what the manifest lists, and gives each a content-hashed URL under /assets/", () => {
    const assets = createAssets(manifest);
    expect(assets.has("plush.glb")).toBe(true);
    expect(assets.has("nope.glb")).toBe(false);
    expect(assets.url("plush.glb")).toBe(`/assets/sha256/${"a".repeat(64)}.glb`);
    expect(createAssets(manifest, { base: "https://cdn.example/a/" }).url("drop.ogg")).toBe(`https://cdn.example/a/sha256/${"b".repeat(64)}.ogg`);
    expect(assets.bytes("drop.ogg")).toBe(100);
    expect(() => assets.url("nope.glb")).toThrow(/assets:sync/);
  });

  it("preloads, reporting progress by bytes, and fails loudly on a missing file", async () => {
    const fetch = vi.fn(async () => ok);
    const progress: number[] = [];
    await createAssets(manifest, { fetch }).preload(undefined, { onProgress: (f) => progress.push(f) });
    expect(fetch).toHaveBeenCalledTimes(2);
    expect(progress[0]).toBe(0);
    expect(progress.at(-1)).toBe(1);
    await createAssets(manifest, { fetch }).preload(["drop.ogg"]);
    await expect(createAssets(manifest, { fetch: async () => ({ ...ok, ok: false, status: 404 }) }).preload()).rejects.toThrow(/404/);
    await createAssets({ assets: [] }, { fetch }).preload(); // nothing to load
  });

  it("loads a GLB by name, and lets a game go on without one it can draw without", async () => {
    const { scene, dispose } = await createHeadlessScene();
    const assets = createAssets(manifest);
    const load = vi.fn(async () => new AssetContainer(scene));
    expect(await loadMesh(scene, assets, "plush.glb", load)).toBeInstanceOf(AssetContainer);
    expect(load).toHaveBeenCalledWith(assets.url("plush.glb"), scene, { pluginExtension: ".glb" });
    expect(await tryLoadMesh(scene, assets, "missing.glb", load)).toBeUndefined();
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    expect(await tryLoadMesh(scene, assets, "plush.glb", async () => Promise.reject(new Error("404")))).toBeUndefined();
    expect(warn).toHaveBeenCalled();
    expect(await tryLoadMesh(scene, assets, "plush.glb", load)).toBeInstanceOf(AssetContainer);
    const gltf = createAssets({ assets: [{ ...manifest.assets[0]!, name: "scene.gltf" }] });
    await loadMesh(scene, gltf, "scene.gltf", load);
    expect(load).toHaveBeenLastCalledWith(gltf.url("scene.gltf"), scene, { pluginExtension: ".gltf" });
    dispose();
  });
});
