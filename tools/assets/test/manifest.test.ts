import { describe, expect, it } from "vitest";
import { contentType, extensionOf, formatManifest, keyFor, parseManifest, plan } from "../src/manifest.ts";

const A = "a".repeat(64);
const B = "b".repeat(64);

describe("asset keys and types", () => {
  it("keys a file by its content's sha256 and its extension, typed by extension", () => {
    expect(keyFor(A, "models/Plush.GLB")).toBe(`sha256/${A}.glb`);
    expect(keyFor(A, "noext")).toBe(`sha256/${A}.bin`);
    expect(() => keyFor("xyz", "a.glb")).toThrow(/sha256/);
    expect(extensionOf("clip.MP4")).toBe("mp4");
    expect(contentType("plush.glb")).toBe("model/gltf-binary");
    expect(contentType("drop.ogg")).toBe("audio/ogg");
    expect(contentType("odd.xyz")).toBe("application/octet-stream");
  });
});

describe("planning a sync", () => {
  it("uploads new and changed files, keeps hand-written source and licence, and drops files no longer there", () => {
    const previous = {
      assets: [
        { name: "plush.glb", key: `sha256/${A}.glb`, bytes: 1, type: "model/gltf-binary", source: "Blender", license: "own work" },
        { name: "gone.png", key: `sha256/${A}.png`, bytes: 1, type: "image/png", source: "x", license: "y" },
      ],
    };
    const p = plan(previous, [
      { name: "plush.glb", sha256: A, bytes: 10 },
      { name: "mountain.glb", sha256: B, bytes: 20 },
    ]);
    expect(p.manifest.assets.map((f) => f.name)).toEqual(["mountain.glb", "plush.glb"]);
    expect(p.manifest.assets[1]).toMatchObject({ source: "Blender", license: "own work", bytes: 10 });
    expect(p.upload.map((f) => f.name)).toEqual(["mountain.glb"]); // plush is unchanged
    expect(p.undocumented).toEqual(["mountain.glb"]);
    expect(plan(previous, [{ name: "plush.glb", sha256: B, bytes: 10 }]).upload).toHaveLength(1); // changed content
    expect(plan(previous, [{ name: "plush.glb", sha256: A, bytes: 10 }], { all: true }).upload).toHaveLength(1);
    const stopped = { assets: [{ ...previous.assets[0]!, license: "" }] }; // the last sync stopped before uploading
    expect(plan(stopped, [{ name: "plush.glb", sha256: A, bytes: 10 }]).upload).toHaveLength(1);
  });
});

describe("the manifest file", () => {
  it("round-trips, and refuses entries without a source, a licence or a well-formed key", () => {
    const m = { assets: [{ name: "p.glb", key: `sha256/${A}.glb`, bytes: 3, type: "model/gltf-binary", source: "s", license: "l" }] };
    expect(parseManifest(formatManifest(m))).toEqual(m);
    expect(formatManifest(m).endsWith("\n")).toBe(true);
    expect(() => parseManifest("{}")).toThrow(/assets/);
    expect(() => parseManifest(JSON.stringify({ assets: [{ ...m.assets[0], license: undefined }] }))).toThrow(/license/);
    expect(() => parseManifest(JSON.stringify({ assets: [{ ...m.assets[0], key: "models/p.glb" }] }))).toThrow(/key/);
  });
});
