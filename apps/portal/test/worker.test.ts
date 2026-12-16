import { describe, expect, it } from "vitest";
import worker, { type AssetBucket, type AssetCache, type AssetObject, IMMUTABLE, serveAsset, span } from "../src/worker.ts";

const KEY = `sha256/${"a".repeat(64)}.glb`;
const BYTES = new TextEncoder().encode("0123456789");
const ETAG = '"abc"';

/** A fake R2 bucket holding one file, answering ranges and If-None-Match the way R2 does. */
function fakeBucket(): AssetBucket & { gets: number } {
  const object = (range?: AssetObject["range"], body = true): AssetObject => {
    let bytes = BYTES;
    if (range && !("suffix" in range)) bytes = BYTES.slice(range.offset ?? 0, (range.offset ?? 0) + (range.length ?? BYTES.length));
    if (range && "suffix" in range) bytes = BYTES.slice(BYTES.length - range.suffix);
    return {
      size: BYTES.length,
      httpEtag: ETAG,
      body: body ? new Blob([bytes]).stream() : undefined,
      range,
      writeHttpMetadata: (h) => h.set("Content-Type", "model/gltf-binary"),
    };
  };
  const bucket = {
    gets: 0,
    async get(key: string, { range, onlyIf }: { range: Headers; onlyIf: Headers }) {
      bucket.gets++;
      if (key !== KEY) return null;
      if (onlyIf.get("if-none-match") === ETAG) return object(undefined, false);
      const r = /bytes=(\d*)-(\d*)/.exec(range.get("range") ?? "");
      if (!r) return object();
      if (r[1] === "") return object({ suffix: Number(r[2]) });
      return object({ offset: Number(r[1]), length: r[2] === "" ? undefined : Number(r[2]) - Number(r[1]) + 1 });
    },
    async head(key: string) {
      return key === KEY ? object(undefined, false) : null;
    },
  };
  return bucket;
}

const req = (path: string, init?: RequestInit) => new Request(`https://games.example/assets/${path}`, init);

describe("the /assets/* Worker", () => {
  it("serves a content-hashed file whole, typed, immutable, with its ETag", async () => {
    const res = await serveAsset(req(KEY), fakeBucket());
    expect(res.status).toBe(200);
    expect(await res.text()).toBe("0123456789");
    expect(res.headers.get("Content-Type")).toBe("model/gltf-binary");
    expect(res.headers.get("Cache-Control")).toBe(IMMUTABLE);
    expect(res.headers.get("ETag")).toBe(ETAG);
    expect(res.headers.get("Accept-Ranges")).toBe("bytes");
    expect(res.headers.get("Content-Length")).toBe("10");
  });

  it("answers ranges with 206, so video can seek", async () => {
    const mid = await serveAsset(req(KEY, { headers: { Range: "bytes=2-5" } }), fakeBucket());
    expect(mid.status).toBe(206);
    expect(await mid.text()).toBe("2345");
    expect(mid.headers.get("Content-Range")).toBe("bytes 2-5/10");
    const open = await serveAsset(req(KEY, { headers: { Range: "bytes=7-" } }), fakeBucket());
    expect(open.headers.get("Content-Range")).toBe("bytes 7-9/10");
    const tail = await serveAsset(req(KEY, { headers: { Range: "bytes=-3" } }), fakeBucket());
    expect(await tail.text()).toBe("789");
    expect(tail.headers.get("Content-Range")).toBe("bytes 7-9/10");
  });

  it("answers a matching If-None-Match with 304, and HEAD with the size and no body", async () => {
    expect((await serveAsset(req(KEY, { headers: { "If-None-Match": ETAG } }), fakeBucket())).status).toBe(304);
    const head = await serveAsset(req(KEY, { method: "HEAD" }), fakeBucket());
    expect(head.status).toBe(200);
    expect(head.headers.get("Content-Length")).toBe("10");
    expect(await head.text()).toBe("");
  });

  it("is 404 for unknown keys and anything not shaped like a hashed key, and 405 for other methods", async () => {
    expect((await serveAsset(req(`sha256/${"b".repeat(64)}.glb`), fakeBucket())).status).toBe(404);
    for (const bad of ["", "models/plush.glb", `sha256/${"a".repeat(63)}.glb`, `sha256/${"A".repeat(64)}.glb`, `sha256/${"a".repeat(64)}`, "../secret"]) {
      expect((await serveAsset(req(bad), fakeBucket())).status).toBe(404);
    }
    expect((await serveAsset(req(KEY, { method: "POST" }), fakeBucket())).status).toBe(405);
  });

  it("goes through the cache for whole GETs: stores the first, serves the next from it", async () => {
    const store = new Map<string, Response>();
    const cache: AssetCache = { match: async (r) => store.get(r.url)?.clone(), put: async (r, res) => void store.set(r.url, res) };
    const bucket = fakeBucket();
    const waits: Promise<unknown>[] = [];
    await serveAsset(req(KEY), bucket, cache, (p) => waits.push(p));
    await Promise.all(waits);
    const again = await serveAsset(req(KEY), bucket, cache);
    expect(await again.text()).toBe("0123456789");
    expect(bucket.gets).toBe(1);
    await serveAsset(req(KEY, { headers: { Range: "bytes=0-1" } }), bucket, cache); // ranges skip the cache
    expect(bucket.gets).toBe(2);
  });

  it("is the Worker's fetch handler, with the bucket binding", async () => {
    const res = await worker.fetch(req(KEY), { BUCKET: fakeBucket() }, { waitUntil: () => {} });
    expect(res.status).toBe(200);
  });
});

describe("the range R2 sends back", () => {
  it("reads every shape R2 may use, a missing number running to the file's ends", () => {
    expect(span({ offset: 2, length: 4 }, 10)).toEqual([2, 4]);
    expect(span({ offset: 7 }, 10)).toEqual([7, 3]);
    expect(span({ suffix: 3 }, 10)).toEqual([7, 3]);
    // An open range from the start (`bytes=0-`, as browsers ask for video) once gave "bytes NaN-NaN/size".
    expect(span({ suffix: undefined } as unknown as { suffix: number }, 10)).toEqual([0, 10]);
    expect(span({ offset: undefined, length: undefined }, 10)).toEqual([0, 10]);
    expect(span({ offset: Number.NaN } as { offset: number }, 10)).toEqual([0, 10]);
  });

  it("never reaches past the file", () => {
    expect(span({ offset: 4, length: 50 }, 10)).toEqual([4, 6]);
    expect(span({ suffix: 50 }, 10)).toEqual([0, 10]);
  });
});
