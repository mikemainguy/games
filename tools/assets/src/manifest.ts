// A game's binary assets, as the repo records them (dec-d1w07s3, dec-z2j927f): the files themselves live in R2
// under content-hashed keys; the repo holds only assets.manifest.json. Pure, so it's tested without R2 or disk.
import { createHash } from "node:crypto";

/** One file: what the game calls it, where it lives in R2, and where it came from (the repo is public). */
export interface AssetEntry {
  /** Its path in the game's assets/ folder, with forward slashes: what the game asks for. */
  name: string;
  /** `sha256/<hex>.<ext>`: the R2 key, and its path under /assets/. */
  key: string;
  bytes: number;
  /** Its content type, sent with it. */
  type: string;
  /** Where it came from: who made it, from what. Required. */
  source: string;
  /** Its licence, or that it's the project's own work. Required. */
  license: string;
}

export interface Manifest {
  assets: AssetEntry[];
  /** Written by a sync that stopped for missing sources or licences: the files it would have uploaded, uploaded next time. */
  pending?: string[];
}

/** A file found in the game's assets/ folder. */
export interface ScannedFile {
  name: string;
  sha256: string;
  bytes: number;
}

/** The bucket every game's assets go in (apps/portal/wrangler.jsonc binds it). */
export const BUCKET = "games-assets";

const TYPES: Record<string, string> = {
  glb: "model/gltf-binary",
  gltf: "model/gltf+json",
  bin: "application/octet-stream",
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  webp: "image/webp",
  avif: "image/avif",
  ktx2: "image/ktx2",
  mp3: "audio/mpeg",
  ogg: "audio/ogg",
  opus: "audio/ogg",
  wav: "audio/wav",
  m4a: "audio/mp4",
  mp4: "video/mp4",
  webm: "video/webm",
  json: "application/json",
};

/** The file's extension, lowercase (what its key ends with), or "bin". */
export function extensionOf(name: string): string {
  const ext = /\.([a-z0-9]{1,8})$/i.exec(name)?.[1]?.toLowerCase();
  return ext ?? "bin";
}

export const contentType = (name: string): string => TYPES[extensionOf(name)] ?? "application/octet-stream";

export const keyFor = (sha256: string, name: string): string => {
  if (!/^[0-9a-f]{64}$/.test(sha256)) throw new Error(`Not a sha256 hex digest: ${sha256}`);
  return `sha256/${sha256}.${extensionOf(name)}`;
};

/**
 * Whether bytes are what a key names: its content hash. A pull keeps a cached file only if so, so an empty
 * file left by a failed download (wrangler writes the file before it knows the download worked) is fetched again.
 */
export function holdsKey(bytes: Uint8Array | undefined, key: string): boolean {
  const want = /^sha256\/([0-9a-f]{64})\./.exec(key)?.[1];
  return !!bytes && !!want && createHash("sha256").update(bytes).digest("hex") === want;
}

export interface Plan {
  /** The manifest to write: every file in the folder, sorted by name, keeping what was written by hand. */
  manifest: Manifest;
  /** Files with no source or licence yet: nothing is uploaded until they're filled in. */
  undocumented: string[];
  /** Files whose content is new since the last manifest: these are uploaded. */
  upload: AssetEntry[];
}

/**
 * What a sync does: each scanned file becomes an entry (keeping the previous one's source and licence), new
 * or changed content is uploaded, and files no longer in the folder leave the manifest (their R2 objects stay).
 */
export function plan(previous: Manifest, scanned: ScannedFile[], { all = false } = {}): Plan {
  const before = new Map(previous.assets.map((f) => [f.name, f]));
  const files = [...scanned]
    .sort((a, b) => a.name.localeCompare(b.name))
    .map((s): AssetEntry => {
      const old = before.get(s.name);
      return { name: s.name, key: keyFor(s.sha256, s.name), bytes: s.bytes, type: contentType(s.name), source: old?.source ?? "", license: old?.license ?? "" };
    });
  const undocumented = files.filter((f) => !f.source.trim() || !f.license.trim()).map((f) => f.name);
  // A sync that stops writes the new keys anyway, so the next one can't tell from them what reached R2: it reads
  // `pending` instead (and, from manifests older than that, an entry still undocumented means everything).
  const stopped = previous.assets.some((f) => !f.source.trim() || !f.license.trim());
  const pending = new Set(previous.pending ?? []);
  const upload = files.filter((f) => all || stopped || pending.has(f.name) || before.get(f.name)?.key !== f.key);
  const manifest: Manifest = undocumented.length > 0 && upload.length > 0 ? { assets: files, pending: upload.map((f) => f.name) } : { assets: files };
  return { manifest, undocumented, upload };
}

/** Reads a manifest's JSON, checking its shape. */
export function parseManifest(json: string): Manifest {
  const data = JSON.parse(json) as Partial<Manifest>;
  if (!Array.isArray(data.assets)) throw new Error("assets.manifest.json: expected { assets: [...] }");
  for (const f of data.assets) {
    for (const field of ["name", "key", "type", "source", "license"] as const) {
      if (typeof f[field] !== "string") throw new Error(`assets.manifest.json: ${f.name ?? "an entry"} has no ${field}`);
    }
    if (!/^sha256\/[0-9a-f]{64}\.[a-z0-9]{1,8}$/.test(f.key)) throw new Error(`assets.manifest.json: ${f.name} has a malformed key`);
  }
  if (data.pending !== undefined && !(Array.isArray(data.pending) && data.pending.every((n) => typeof n === "string"))) {
    throw new Error("assets.manifest.json: pending should be a list of file names");
  }
  return data as Manifest;
}

export const formatManifest = (m: Manifest): string => `${JSON.stringify(m, null, 2)}\n`;
