import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Writable } from "node:stream";
import type { Plugin } from "vite";
import { describe, expect, it } from "vitest";
import { defineEslintConfig } from "../eslint.js";
import { defineGameViteConfig, localAsset } from "../vite.js";
import { COVERAGE_THRESHOLD, defineVitestConfig } from "../vitest.js";

describe("defineVitestConfig", () => {
  it("runs headless in node with a 90% coverage floor", () => {
    const config = defineVitestConfig();
    expect(config.test?.environment).toBe("node");
    expect(COVERAGE_THRESHOLD).toBe(90);
    expect(config.test?.coverage).toMatchObject({
      provider: "v8",
      thresholds: { lines: 90, functions: 90, branches: 90, statements: 90 },
    });
  });

  it("merges overrides over the preset", () => {
    const config = defineVitestConfig({ test: { testTimeout: 1234 } });
    expect(config.test?.testTimeout).toBe(1234);
    expect(config.test?.environment).toBe("node");
  });
});

describe("defineGameViteConfig", () => {
  it("serves the game from the portal at /games/<slug>/", () => {
    expect(defineGameViteConfig({ slug: "roll-to-the-pad" }).base).toBe("/games/roll-to-the-pad/");
  });

  it.each(["", "Roll", "a b", "-x", "x-", "a--b", "../x"])("rejects the slug %j", (slug) => {
    expect(() => defineGameViteConfig({ slug })).toThrow(/Invalid game slug/);
  });

  it("merges overrides over the preset", () => {
    const config = defineGameViteConfig({ slug: "demo" }, { build: { sourcemap: false } });
    expect(config.build?.sourcemap).toBe(false);
    expect(config.build?.target).toBe("es2022");
  });
});

describe("defineEslintConfig", () => {
  it("returns a flat config with extra configs appended last", () => {
    const extra = { rules: { "no-console": "error" as const } };
    const configs = defineEslintConfig(extra);
    expect(configs.length).toBeGreaterThan(3);
    expect(configs.at(-1)).toEqual(extra);
  });
});

describe("serving /assets/* in dev and preview (iss-aqq2ez1)", () => {
  const key = `sha256/${"c".repeat(64)}.glb`;
  const game = () => {
    const root = mkdtempSync(join(tmpdir(), "game-"));
    mkdirSync(join(root, "assets"));
    writeFileSync(join(root, "assets.manifest.json"), JSON.stringify({ assets: [{ name: "plush.glb", key, type: "model/gltf-binary" }] }));
    return root;
  };

  it("finds an asset in the game's assets/ folder, else the pulled cache, else nowhere", () => {
    const root = game();
    expect(localAsset(root, key)).toBeUndefined();
    mkdirSync(join(root, ".asset-cache", "sha256"), { recursive: true });
    writeFileSync(join(root, ".asset-cache", key), "cached");
    expect(localAsset(root, key)).toEqual({ file: join(root, ".asset-cache", key), type: "model/gltf-binary" });
    writeFileSync(join(root, "assets", "plush.glb"), "source");
    expect(localAsset(root, key)?.file).toBe(join(root, "assets", "plush.glb"));
    expect(localAsset(mkdtempSync(join(tmpdir(), "bare-")), key)).toBeUndefined();
  });

  it("is in every game's config, and answers only /assets/ paths", async () => {
    const root = game();
    writeFileSync(join(root, "assets", "plush.glb"), "glb bytes");
    const plugin = defineGameViteConfig({ slug: "demo" }).plugins?.flat().find((p) => p && typeof p === "object" && "name" in p && p.name === "g:serve-assets") as Plugin;
    expect(plugin).toBeDefined();
    (plugin.configResolved as (c: { root: string }) => void)({ root });
    let handle: (req: { url?: string }, res: unknown, next: () => void) => void = () => {};
    (plugin.configureServer as (s: unknown) => void)({ middlewares: { use: (h: typeof handle) => (handle = h) } });
    let passed = 0;
    handle({ url: "/games/demo/" }, {}, () => passed++);
    expect(passed).toBe(1);
    const sent = await new Promise<{ status: number; type?: string; body: string }>((done) => {
      const chunks: Buffer[] = [];
      const res = Object.assign(new Writable({ write: (c, _e, cb) => (chunks.push(c as Buffer), cb()) }), {
        statusCode: 200,
        headers: {} as Record<string, string>,
        setHeader(k: string, v: string) {
          this.headers[k] = v;
        },
      });
      res.on("finish", () => done({ status: res.statusCode, type: res.headers["Content-Type"], body: Buffer.concat(chunks).toString() }));
      handle({ url: `/assets/${key}` }, res, () => {});
    });
    expect(sent).toEqual({ status: 200, type: "model/gltf-binary", body: "glb bytes" });
    const missing = { statusCode: 200, body: "", end(b: string) { this.body = b; } };
    handle({ url: `/assets/sha256/${"d".repeat(64)}.glb` }, missing, () => {});
    expect(missing.statusCode).toBe(404);
    let previewed = false;
    (plugin.configurePreviewServer as (s: unknown) => void)({ middlewares: { use: () => (previewed = true) } });
    expect(previewed).toBe(true);
  });
});
