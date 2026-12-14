import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { contentType, extensionOf, formatManifest, holdsKey, keyFor, parseManifest, plan } from "../src/manifest.ts";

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

  it("uploads, once the sources and licences are filled in, what a stopped sync left pending", () => {
    const scanned = [{ name: "car.glb", sha256: A, bytes: 10 }];
    const first = plan({ assets: [] }, scanned); // stops: no source or licence yet
    expect(first.undocumented).toEqual(["car.glb"]);
    expect(first.manifest.pending).toEqual(["car.glb"]);
    const filled = { ...first.manifest, assets: first.manifest.assets.map((f) => ({ ...f, source: "pack", license: "RF" })) };
    const second = plan(parseManifest(formatManifest(filled)), scanned); // same key as written, but never uploaded
    expect(second.upload.map((f) => f.name)).toEqual(["car.glb"]);
    expect(second.manifest.pending).toBeUndefined();
    expect(plan(second.manifest, scanned).upload).toHaveLength(0);
    expect(() => parseManifest('{"assets":[],"pending":[1]}')).toThrow(/pending/);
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

describe("holdsKey: whether a cached file is what its key names", () => {
  const bytes = new TextEncoder().encode("a model");
  const key = `sha256/${createHash("sha256").update(bytes).digest("hex")}.glb`;

  it("accepts the bytes the key's hash names, and nothing else", () => {
    expect(holdsKey(bytes, key)).toBe(true);
    expect(holdsKey(new Uint8Array(0), key)).toBe(false); // what a failed pull left behind
    expect(holdsKey(bytes.subarray(0, 3), key)).toBe(false); // cut off
    expect(holdsKey(undefined, key)).toBe(false);
    expect(holdsKey(bytes, "car-1.glb")).toBe(false); // not a content key
  });
});
