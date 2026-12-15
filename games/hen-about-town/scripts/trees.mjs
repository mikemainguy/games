/* global URL, console, process, structuredClone -- a Node script */
/**
 * Make the trees' GLBs (tree-<kind>.glb) with EZ-Tree (MIT, github.com/dgreenheck/ez-tree), and their sizes.
 *
 * Each kind is one of EZ-Tree's presets, grown from its seed, scaled to a height in metres, its trunk at the origin
 * on the ground. Bark keeps EZ-Tree's colour, normal and roughness maps (CC0: Poly Haven and TextureCan); leaves are
 * its alpha-cut cards, their normals pointing out from the crown's middle so a crown shades as one round thing, and
 * each card is two faces (one per side) so neither side lights backwards. Textures shrink to TEXTURE px, as WebP
 * (needs `cwebp` on the PATH). Prints JSON for src/levels/trees.json: each kind's height, trunk radius, how high
 * the trunk is bare (`clear`) and how wide the crown is (`crown`, a radius).
 *
 *   node scripts/trees.mjs <out dir>          (from games/hen-about-town)
 */
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { register } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Document, Logger, NodeIO } from "@gltf-transform/core";
import { EXTTextureWebP, KHRMeshQuantization } from "@gltf-transform/extensions";
import { quantize } from "@gltf-transform/functions";
import * as THREE from "three";

register("./ez-tree-hooks.mjs", import.meta.url);
// EZ-Tree loads its textures with three's browser loader as it's imported: here they're only file paths.
THREE.TextureLoader.prototype.load = (path) => Object.assign(new THREE.Texture(), { name: path });
// Its source, not its build: the package exports only the bundle, which inlines the images.
const EZ = new URL("../node_modules/@dgreenheck/ez-tree/src/lib/", import.meta.url);
const { Tree } = await import(new URL("index.js", EZ).href);
const { loadPreset } = await import(new URL("presets/index.js", EZ).href);

const OUT = process.argv[2];
if (!OUT) throw new Error("usage: node scripts/trees.mjs <out dir>");
const TEXTURE = 512;
/** Fewer leaf cards than EZ-Tree's presets (each made bigger to cover as much): ~40% fewer triangles. */
const LEAVES = 0.6;

/** What the game calls each kind: EZ-Tree's preset, and how tall it stands (metres). The town's buildings are 4–6 m. */
const KINDS = {
  "oak-small": { preset: "Oak Small", height: 4.5 },
  oak: { preset: "Oak Medium", height: 7 },
  "oak-large": { preset: "Oak Large", height: 9 },
  ash: { preset: "Ash Medium", height: 7.5 },
  "ash-large": { preset: "Ash Large", height: 9.5 },
  "aspen-small": { preset: "Aspen Small", height: 5 },
  aspen: { preset: "Aspen Medium", height: 8 },
  pine: { preset: "Pine Medium", height: 7.5 },
  "pine-large": { preset: "Pine Large", height: 10 },
};

const work = mkdtempSync(join(tmpdir(), "trees-"));
/** A texture file shrunk to WebP, once per file. */
const webps = new Map();
function webp(path, quality) {
  if (!webps.has(path)) {
    const out = join(work, `${webps.size}.webp`);
    execFileSync("cwebp", ["-quiet", "-q", String(quality), "-alpha_q", "100", "-resize", String(TEXTURE), String(TEXTURE), path, "-o", out]);
    webps.set(path, readFileSync(out));
  }
  return webps.get(path);
}

const linear = (hex) => {
  const c = new THREE.Color(hex); // three keeps colours linear
  return [c.r, c.g, c.b, 1];
};

function grow(preset) {
  const tree = new Tree();
  const options = structuredClone(loadPreset(preset));
  options.leaves.count = Math.max(1, Math.round(options.leaves.count * LEAVES));
  options.leaves.size /= Math.sqrt(LEAVES);
  tree.loadFromJson(options);
  return tree;
}

function exportKind(kind, { preset, height }) {
  const tree = grow(preset);
  const { options } = tree;
  const b = tree.branchesMesh.geometry;
  const l = tree.leavesMesh.geometry;
  const bp = b.attributes.position.array;
  const lp = l.attributes.position.array;
  let top = 0;
  for (const p of [bp, lp]) for (let i = 1; i < p.length; i += 3) top = Math.max(top, p[i]);
  const k = height / top;

  // Bark: EZ-Tree repeats its texture (x, 1/y) and three's v runs up the image; glTF's runs down.
  const { x: sx, y: sy } = options.bark.textureScale;
  const buv = b.attributes.uv.array;
  const barkUv = new Float32Array(buv.length);
  for (let i = 0; i < buv.length; i += 2) [barkUv[i], barkUv[i + 1]] = [buv[i] * sx, 1 - buv[i + 1] / sy];
  const barkPos = Float32Array.from(bp, (v) => v * k);

  // Leaves: scaled; normals out from the crown's middle; each card twice, once wound each way.
  const leafPos = Float32Array.from(lp, (v) => v * k);
  const lo = [Infinity, Infinity, Infinity];
  const hi = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < leafPos.length; i++) [lo[i % 3], hi[i % 3]] = [Math.min(lo[i % 3], leafPos[i]), Math.max(hi[i % 3], leafPos[i])];
  const mid = [0, 1, 2].map((a) => (lo[a] + hi[a]) / 2);
  const leafNormal = new Float32Array(leafPos.length);
  for (let i = 0; i < leafPos.length; i += 3) {
    const d = [0, 1, 2].map((a) => (leafPos[i + a] - mid[a]) / Math.max(0.01, (hi[a] - lo[a]) / 2));
    const n = Math.hypot(...d) || 1;
    for (let a = 0; a < 3; a++) leafNormal[i + a] = d[a] / n;
  }
  const luv = l.attributes.uv.array;
  const leafUv = Float32Array.from(luv, (v, i) => (i % 2 ? 1 - v : v));
  const li = l.index.array;
  const leafIndex = new Uint32Array(li.length * 2);
  leafIndex.set(li);
  for (let i = 0; i < li.length; i += 3) leafIndex.set([li[i], li[i + 2], li[i + 1]], li.length + i);

  const doc = new Document().setLogger(new Logger(Logger.Verbosity.WARN)); // stdout is the JSON
  const buffer = doc.createBuffer();
  doc.createExtension(EXTTextureWebP).setRequired(true);
  const texture = (path, quality) => doc.createTexture(path.split("/").pop()).setImage(webp(path, quality)).setMimeType("image/webp");
  const bark = options.bark.type;
  const barkDir = new URL("assets/", EZ).pathname;
  const barkMat = doc
    .createMaterial("bark")
    .setBaseColorFactor(linear(options.bark.tint))
    .setBaseColorTexture(texture(`${barkDir}bark/${bark}_color_1k.jpg`, 80))
    .setNormalTexture(texture(`${barkDir}bark/${bark}_normal_1k.jpg`, 90))
    .setMetallicRoughnessTexture(texture(`${barkDir}bark/${bark}_roughness_1k.jpg`, 80)) // grey: metal is B, so the factor 0 cancels it
    .setMetallicFactor(0)
    .setRoughnessFactor(1);
  const leafMat = doc
    .createMaterial("leaves")
    .setBaseColorFactor(linear(options.leaves.tint))
    .setBaseColorTexture(texture(`${barkDir}leaves/${options.leaves.type}_color.png`, 85))
    .setAlphaMode("MASK")
    .setAlphaCutoff(options.leaves.alphaTest)
    .setMetallicFactor(0)
    .setRoughnessFactor(0.85);

  const accessor = (type, array) => doc.createAccessor().setType(type).setArray(array).setBuffer(buffer);
  const prim = (pos, normal, uv, index, material) =>
    doc
      .createPrimitive()
      .setAttribute("POSITION", accessor("VEC3", pos))
      .setAttribute("NORMAL", accessor("VEC3", normal))
      .setAttribute("TEXCOORD_0", accessor("VEC2", uv))
      .setIndices(accessor("SCALAR", index))
      .setMaterial(material);
  const trunk = doc.createMesh("trunk").addPrimitive(prim(barkPos, Float32Array.from(b.attributes.normal.array), barkUv, Uint32Array.from(b.index.array), barkMat));
  const crown = doc.createMesh("crown").addPrimitive(prim(leafPos, leafNormal, leafUv, leafIndex, leafMat));
  const root = doc.createNode(kind).addChild(doc.createNode("trunk").setMesh(trunk)).addChild(doc.createNode("crown").setMesh(crown));
  doc.createScene(kind).addChild(root);

  // The trunk's radius at the ground, and how high it's bare: the lowest leaf.
  let r = 0;
  for (let i = 0; i < barkPos.length; i += 3) if (barkPos[i + 1] < 0.05 * height) r = Math.max(r, Math.hypot(barkPos[i], barkPos[i + 2]));
  const crownR = Math.max(hi[0] - lo[0], hi[2] - lo[2]) / 2;
  const round = (v) => Math.round(v * 100) / 100;
  return {
    doc,
    shape: { h: height, trunk: round(r), clear: round(Math.max(0, lo[1])), crown: round(crownR) },
    tris: (b.index.count + leafIndex.length) / 3,
  };
}

const io = new NodeIO().registerExtensions([EXTTextureWebP, KHRMeshQuantization]);
const shapes = {};
for (const [kind, spec] of Object.entries(KINDS)) {
  const { doc, shape, tris } = exportKind(kind, spec);
  await doc.transform(quantize()); // 16-bit positions, 8-bit normals: Babylon reads KHR_mesh_quantization
  const bytes = await io.writeBinary(doc);
  writeFileSync(join(OUT, `tree-${kind}.glb`), bytes);
  shapes[kind] = shape;
  console.error(`${kind}: ${tris} triangles, ${Math.round(bytes.length / 1024)} KB`);
}
console.log(JSON.stringify(shapes, null, 2));
