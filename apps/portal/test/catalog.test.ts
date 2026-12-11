import { describe, expect, it } from "vitest";
import { CatalogError, MAX_THUMBNAIL_BYTES, findGameDirs, loadCatalog, parseGame, sortGames } from "../src/catalog.ts";
import { game, gameJson, repo } from "./fixtures.ts";

describe("parseGame", () => {
  it("accepts a valid game.json and records its folder", () => {
    expect(parseGame(gameJson(), "games/demo", true)).toMatchObject({ slug: "demo", dir: "games/demo", hasThumbnail: true });
  });

  it("reports every problem at once, naming the file", () => {
    const bad = { slug: "Bad Slug", status: "soon", released: "Dec 1", platforms: ["tv"], color: "red", vrekIssue: "x" };
    let message = "";
    try {
      parseGame(bad, "games/bad");
    } catch (error) {
      expect(error).toBeInstanceOf(CatalogError);
      message = (error as Error).message;
    }
    expect(message).toMatch(/^games\/bad\/game\.json:/);
    for (const field of ["slug", "title", "description", "controls", "status", "released", "platforms", "color", "vrekIssue"]) {
      expect(message).toContain(field);
    }
  });

  it.each([
    ["a non-object", [], /must be a JSON object/],
    ["a slug that doesn't match its folder", gameJson({ slug: "other" }), /must match its folder/],
    ["a live game without a release date", gameJson({ released: null }), /needs a released date/],
    ["empty platforms", gameJson({ platforms: [] }), /platforms/],
  ])("rejects %s", (_name, raw, message) => {
    expect(() => parseGame(raw, "games/demo")).toThrow(message);
  });

  it("lets templates use any slug but keeps them drafts", () => {
    expect(parseGame(gameJson({ slug: "template", status: "draft", released: null }), "templates/game").slug).toBe("template");
    expect(() => parseGame(gameJson({ slug: "template" }), "templates/game")).toThrow(/templates must stay drafts/);
  });
});

describe("sortGames", () => {
  it("puts live games newest first, then drafts by title", () => {
    const sorted = sortGames([
      game({ slug: "old", released: "2026-01-01" }),
      game({ slug: "draft-b", title: "B", status: "draft", released: null }),
      game({ slug: "new", released: "2026-12-01" }),
      game({ slug: "draft-a", title: "A", status: "draft", released: null }),
    ]);
    expect(sorted.map((g) => g.slug)).toEqual(["new", "old", "draft-a", "draft-b"]);
  });
});

describe("loadCatalog", () => {
  const root = repo({
    "games/alpha/game.json": gameJson({ slug: "alpha", released: "2026-11-01" }),
    "games/beta/game.json": gameJson({ slug: "beta", status: "draft", released: null }),
    "games/beta/thumbnail.png": Buffer.alloc(10),
    "games/no-meta/README.md": "not a game",
    "templates/game/game.json": gameJson({ slug: "template", status: "draft", released: null }),
  });

  it("finds game folders under games/ and templates/", () => {
    expect(findGameDirs(root)).toEqual(["games/alpha", "games/beta", "templates/game"]);
    expect(findGameDirs(repo({}))).toEqual([]);
  });

  it("hides drafts unless asked, and notices thumbnails", () => {
    expect(loadCatalog(root, { includeDrafts: false }).map((g) => g.slug)).toEqual(["alpha"]);
    const all = loadCatalog(root, { includeDrafts: true });
    expect(all.map((g) => g.slug)).toEqual(["alpha", "beta", "template"]);
    expect(all.find((g) => g.slug === "beta")?.hasThumbnail).toBe(true);
  });

  it("rejects invalid JSON, oversized thumbnails and duplicate slugs", () => {
    expect(() => loadCatalog(repo({ "games/x/game.json": "{ nope" }), { includeDrafts: true })).toThrow(/not valid JSON/);
    const big = repo({
      "games/demo/game.json": gameJson(),
      "games/demo/thumbnail.png": Buffer.alloc(MAX_THUMBNAIL_BYTES + 1),
    });
    expect(() => loadCatalog(big, { includeDrafts: true })).toThrow(/over 100 KB/);
    const dup = repo({
      "games/demo/game.json": gameJson(),
      "templates/demo-copy/game.json": gameJson({ status: "draft", released: null }),
    });
    expect(() => loadCatalog(dup, { includeDrafts: true })).toThrow(/two games use the slug "demo"/);
  });
});
