// The portal Worker's one script: it runs only for /assets/* (wrangler.jsonc `run_worker_first`), streaming
// content-hashed files from R2 (dec-z2j927f, iss-aqq2ez1). Every other path is the static build, as before.

/** The only keys it serves: `sha256/<64 hex>.<ext>`. Anything else is 404, so the bucket can't be browsed. */
export const ASSET_PATH = /^\/assets\/(sha256\/[0-9a-f]{64}\.[a-z0-9]{1,8})$/;
/** Content-hashed, so a file at a key never changes: caches may keep it for a year. */
export const IMMUTABLE = "public, max-age=31536000, immutable";

/** The parts of R2's API this uses (an R2Bucket in the Workers runtime; a fake in tests). */
export interface AssetObject {
  size: number;
  httpEtag: string;
  /** Absent when a condition (If-None-Match) meant no body. */
  body?: ReadableStream | null;
  range?: { offset?: number; length?: number } | { suffix: number };
  writeHttpMetadata(headers: Headers): void;
}
export interface AssetBucket {
  get(key: string, options: { range: Headers; onlyIf: Headers }): Promise<AssetObject | null>;
  head(key: string): Promise<AssetObject | null>;
}
export interface AssetCache {
  match(request: Request): Promise<Response | undefined>;
  put(request: Request, response: Response): Promise<void>;
}

const notFound = () => new Response("Not found", { status: 404, headers: { "Cache-Control": "no-store" } });

const count = (n: unknown): number | undefined => (typeof n === "number" && Number.isFinite(n) && n >= 0 ? n : undefined);

/**
 * The byte range R2 sent, as `[start, length]`. R2 may leave out any of its numbers (an open range such as
 * `bytes=0-`, which browsers send for video, came back as `NaN-NaN` when a missing one was read as a number), so
 * only the numbers it gives count, and what's missing runs to the file's ends.
 */
export function span(range: NonNullable<AssetObject["range"]>, size: number): [number, number] {
  const r = range as { offset?: unknown; length?: unknown; suffix?: unknown };
  const suffix = count(r.suffix);
  if (suffix !== undefined) return [Math.max(0, size - suffix), Math.min(suffix, size)];
  const start = Math.min(count(r.offset) ?? 0, size);
  return [start, Math.min(count(r.length) ?? size - start, size - start)];
}

/**
 * Serves one request for /assets/*: GET and HEAD, ranges (206, so video can seek), If-None-Match (304),
 * with its type, ETag and an immutable Cache-Control. Whole GETs go through `cache` when there is one.
 */
export async function serveAsset(request: Request, bucket: AssetBucket, cache?: AssetCache, wait: (p: Promise<unknown>) => void = () => {}): Promise<Response> {
  const key = ASSET_PATH.exec(new URL(request.url).pathname)?.[1];
  if (!key) return notFound();
  if (request.method !== "GET" && request.method !== "HEAD") return new Response("Method not allowed", { status: 405, headers: { Allow: "GET, HEAD" } });
  const whole = request.method === "GET" && !request.headers.has("range");
  if (cache && whole) {
    const hit = await cache.match(request);
    if (hit) return hit;
  }
  const object = request.method === "HEAD" ? await bucket.head(key) : await bucket.get(key, { range: request.headers, onlyIf: request.headers });
  if (!object) return notFound();
  const headers = new Headers();
  object.writeHttpMetadata(headers);
  headers.set("ETag", object.httpEtag);
  headers.set("Cache-Control", IMMUTABLE);
  headers.set("Accept-Ranges", "bytes");
  if (request.method === "HEAD") {
    headers.set("Content-Length", String(object.size));
    return new Response(null, { status: 200, headers });
  }
  if (!object.body) return new Response(null, { status: request.headers.has("if-none-match") ? 304 : 412, headers });
  if (request.headers.has("range") && object.range) {
    const [start, length] = span(object.range, object.size);
    headers.set("Content-Range", `bytes ${start}-${start + length - 1}/${object.size}`);
    headers.set("Content-Length", String(length));
    return new Response(object.body, { status: 206, headers });
  }
  headers.set("Content-Length", String(object.size));
  const response = new Response(object.body, { status: 200, headers });
  if (cache && whole) wait(cache.put(request, response.clone()));
  return response;
}

interface Env {
  BUCKET: AssetBucket;
}

export default {
  fetch(request: Request, env: Env, ctx: { waitUntil(p: Promise<unknown>): void }): Promise<Response> {
    const cache = (globalThis as { caches?: { default?: AssetCache } }).caches?.default;
    return serveAsset(request, env.BUCKET, cache, (p) => ctx.waitUntil(p));
  },
};
