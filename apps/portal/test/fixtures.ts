import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import type { Game } from "../src/catalog.ts";

export const REPO = "https://github.com/acme/games";
export const SITE = { url: "https://play.example", name: "Games" };

export function gameJson(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    slug: "demo",
    title: "Demo",
    description: "A demo game.",
    status: "live",
    released: "2026-12-01",
    platforms: ["desktop"],
    controls: "Arrows",
    color: "#336699",
    vrekIssue: "iss-abc1234",
    ...overrides,
  };
}

export function game(overrides: Partial<Game> = {}): Game {
  return { ...(gameJson() as unknown as Game), dir: "games/demo", hasThumbnail: false, ...overrides };
}

/** A throwaway repo: files given as path → contents (objects are written as JSON). */
export function repo(files: Record<string, string | Buffer | object>): string {
  const root = mkdtempSync(join(tmpdir(), "portal-"));
  for (const [file, content] of Object.entries(files)) {
    mkdirSync(dirname(join(root, file)), { recursive: true });
    const data = typeof content === "string" || Buffer.isBuffer(content) ? content : JSON.stringify(content);
    writeFileSync(join(root, file), data);
  }
  return root;
}

/** A game folder with a built dist/. */
export function builtGame(slug: string, overrides: Record<string, unknown> = {}, parent = "games") {
  return {
    [`${parent}/${slug}/game.json`]: gameJson({ slug, title: slug.toUpperCase(), ...overrides }),
    [`${parent}/${slug}/dist/index.html`]: `<html>${slug}</html>`,
    [`${parent}/${slug}/dist/assets/app.js`]: "console.log(1)",
  };
}
