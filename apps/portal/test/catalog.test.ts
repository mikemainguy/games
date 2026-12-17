import { describe, expect, it } from "vitest";
import { CatalogError, MAX_THUMBNAIL_BYTES, findGameDirs, isOut, loadCatalog, parseGame, releaseDay, sortGames } from "../src/catalog.ts";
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

  it("puts scheduled games after released ones, soonest first", () => {
    const sorted = sortGames([
      game({ slug: "draft", status: "draft", released: null }),
      game({ slug: "later", released: "2027-02-01", scheduled: true }),
      game({ slug: "out", released: "2026-12-01" }),
      game({ slug: "soon", released: "2027-01-01", scheduled: true }),
    ]);
    expect(sorted.map((g) => g.slug)).toEqual(["out", "soon", "later", "draft"]);
  });
});

describe("release day", () => {
  it("is the date in Eastern time, in summer and winter", () => {
    expect(releaseDay(new Date("2026-12-18T04:59:00Z"))).toBe("2026-12-17"); // 23:59 EST
    expect(releaseDay(new Date("2026-12-18T05:05:00Z"))).toBe("2026-12-18"); // 00:05 EST
    expect(releaseDay(new Date("2026-07-04T03:59:00Z"))).toBe("2026-07-03"); // 23:59 EDT
    expect(releaseDay(new Date("2026-07-04T04:05:00Z"))).toBe("2026-07-04"); // 00:05 EDT
  });

  it("a game is out once it's live and its date has come", () => {
    expect(isOut(game({ released: "2026-12-18" }), "2026-12-17")).toBe(false);
    expect(isOut(game({ released: "2026-12-18" }), "2026-12-18")).toBe(true);
    expect(isOut(game({ released: "2026-12-18" }), "2027-01-01")).toBe(true);
    expect(isOut(game({ status: "draft", released: "2026-12-01" }), "2026-12-18")).toBe(false);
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

  it("keeps a live game dated later out of production until its day, and marks it scheduled elsewhere", () => {
    const dated = repo({
      "games/alpha/game.json": gameJson({ slug: "alpha", released: "2026-11-01" }),
      "games/gamma/game.json": gameJson({ slug: "gamma", released: "2026-12-18" }),
    });
    expect(loadCatalog(dated, { includeDrafts: false, today: "2026-12-17" }).map((g) => g.slug)).toEqual(["alpha"]);
    expect(loadCatalog(dated, { includeDrafts: false, today: "2026-12-18" }).map((g) => g.slug)).toEqual(["gamma", "alpha"]);
    const preview = loadCatalog(dated, { includeDrafts: true, today: "2026-12-17" });
    expect(preview.map((g) => [g.slug, g.scheduled ?? false])).toEqual([
      ["alpha", false],
      ["gamma", true],
    ]);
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
