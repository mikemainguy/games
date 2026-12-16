import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { assemblePortal, renderHeaders } from "../src/assemble.ts";
import { IMMUTABLE } from "../src/worker.ts";
import { REPO, SITE, builtGame, gameJson, repo } from "./fixtures.ts";

const site = (root: string) => join(root, "site");

describe("assemblePortal", () => {
  it("copies each built game to /games/<slug>/ and writes the launcher", () => {
    const root = repo({
      ...builtGame("alpha"),
      "games/alpha/thumbnail.png": Buffer.alloc(8),
      ...builtGame("template", { status: "draft", released: null }, "templates"),
    });
    const games = assemblePortal({ root, outDir: site(root), includeDrafts: true, repoUrl: REPO, site: SITE });
    expect(games.map((g) => g.slug)).toEqual(["alpha", "template"]);
    expect(readFileSync(join(site(root), "games/alpha/index.html"), "utf8")).toBe("<html>alpha</html>");
    expect(existsSync(join(site(root), "games/alpha/assets/app.js"))).toBe(true);
    expect(existsSync(join(site(root), "games/alpha/thumbnail.png"))).toBe(true);
    expect(existsSync(join(site(root), "games/template/index.html"))).toBe(true);
    expect(readFileSync(join(site(root), "index.html"), "utf8")).toContain('href="/games/alpha/"');
  });

  it("gives each game its head tags and an about page (with its SPEC.md pitch), and writes the sitemap, robots.txt and icon", () => {
    const root = repo({
      ...builtGame("alpha"),
      "games/alpha/dist/index.html": "<html><head><title>alpha</title></head><body></body></html>",
      "games/alpha/SPEC.md": "# Alpha\n\n## Pitch\n\nA pitch.\n",
      "games/alpha/assets.manifest.json": { assets: [{ name: "preview.mp4", key: `sha256/${"b".repeat(64)}.mp4`, type: "video/mp4" }] },
    });
    assemblePortal({ root, outDir: site(root), includeDrafts: false, repoUrl: REPO, site: SITE });
    const out = (path: string) => readFileSync(join(site(root), path), "utf8");
    expect(out("games/alpha/index.html")).toContain('<link rel="canonical" href="https://play.example/games/alpha/">');
    expect(out("games/alpha/about/index.html")).toContain("<p>A pitch.</p>");
    expect(out("games/alpha/about/index.html")).toContain(`<source src="/assets/sha256/${"b".repeat(64)}.mp4" type="video/mp4">`);
    expect(out("sitemap.xml")).toContain("https://play.example/games/alpha/about/");
    expect(out("robots.txt")).toContain("Sitemap: https://play.example/sitemap.xml");
    expect(out("favicon.svg")).toContain("<svg");
  });

  it("leaves drafts and the template out of production, and clears old output", () => {
    const root = repo({
      ...builtGame("alpha"),
      ...builtGame("template", { status: "draft", released: null }, "templates"),
      "site/stale.txt": "old",
    });
    assemblePortal({ root, outDir: site(root), includeDrafts: false, repoUrl: REPO, site: SITE });
    expect(existsSync(join(site(root), "games/template"))).toBe(false);
    expect(existsSync(join(site(root), "stale.txt"))).toBe(false);
    expect(readFileSync(join(site(root), "index.html"), "utf8")).not.toContain("TEMPLATE");
  });

  it("fails clearly, before touching output, when a game isn't built", () => {
    const root = repo({ "games/demo/game.json": gameJson(), "site/keep.txt": "keep" });
    expect(() => assemblePortal({ root, outDir: site(root), includeDrafts: true, repoUrl: REPO, site: SITE })).toThrow(
      /not built yet: games\/demo/,
    );
    expect(existsSync(join(site(root), "keep.txt"))).toBe(true);
  });

  it("copies extra apps to /<path>/ and links them from the footer", () => {
    const root = repo({ ...builtGame("alpha"), "apps/gallery/dist/index.html": "<html>gallery</html>" });
    const extras = [{ dir: "apps/gallery", path: "materials", title: "Material gallery" }];
    assemblePortal({ root, outDir: site(root), includeDrafts: false, repoUrl: REPO, site: SITE, extras });
    expect(readFileSync(join(site(root), "materials/index.html"), "utf8")).toBe("<html>gallery</html>");
    expect(readFileSync(join(site(root), "index.html"), "utf8")).toContain('<a href="/materials/">Material gallery</a>');
  });

  it("fails clearly when an extra app isn't built", () => {
    const root = repo(builtGame("alpha"));
    const extras = [{ dir: "apps/gallery", path: "materials", title: "Material gallery" }];
    expect(() => assemblePortal({ root, outDir: site(root), includeDrafts: true, repoUrl: REPO, site: SITE, extras })).toThrow(
      /not built yet: apps\/gallery/,
    );
  });

  it("writes _headers: every build's content-hashed assets/ cached for good, replacing Cloudflare's revalidate-always default", () => {
    const root = repo({ ...builtGame("alpha"), "apps/gallery/dist/index.html": "<html>gallery</html>" });
    const extras = [{ dir: "apps/gallery", path: "materials", title: "Material gallery" }];
    assemblePortal({ root, outDir: site(root), includeDrafts: false, repoUrl: REPO, site: SITE, extras });
    const headers = readFileSync(join(site(root), "_headers"), "utf8");
    expect(headers).toBe(renderHeaders(extras));
    for (const path of ["/games/:slug/assets/*", "/materials/assets/*"]) {
      expect(headers).toContain(`${path}\n  ! Cache-Control\n  Cache-Control: ${IMMUTABLE}\n`);
    }
    expect(headers).not.toMatch(/^\/\*$|index\.html|^\/assets/m); // HTML keeps revalidating; R2's /assets/ is the Worker's
    expect(headers.split("\n").every((line) => line.length <= 2000)).toBe(true); // Cloudflare's line limit
  });
});
