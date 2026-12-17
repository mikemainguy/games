import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { SLUG_PATTERN } from "@g/config/slug";

export const PLATFORMS = ["desktop", "mobile", "xr"] as const;
export type Platform = (typeof PLATFORMS)[number];
export type Status = "draft" | "live";

/** Thumbnails are committed in the game folder, so they stay small (dec-c5b23ar). */
export const MAX_THUMBNAIL_BYTES = 100 * 1024;

export interface Game {
  slug: string;
  title: string;
  description: string;
  status: Status;
  /** YYYY-MM-DD; required once live. */
  released: string | null;
  platforms: Platform[];
  controls: string;
  /** Card accent colour, #rrggbb. */
  color: string;
  /** The Vrek issue the game was built under. */
  vrekIssue: string;
  /** Repo-relative folder, e.g. "games/roll-to-the-pad". */
  dir: string;
  hasThumbnail: boolean;
  /** Live, but its release date is still to come: kept out of production until that day (dec-a0cj5y2). */
  scheduled?: boolean;
}

export class CatalogError extends Error {}

const isString = (v: unknown): v is string => typeof v === "string" && v.trim() !== "";
const DATE = /^\d{4}-\d{2}-\d{2}$/;

/** Validates one game.json. Every problem is reported at once, naming the file. */
export function parseGame(raw: unknown, dir: string, hasThumbnail = false): Game {
  const file = `${dir}/game.json`;
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) throw new CatalogError(`${file}: must be a JSON object`);
  const g = raw as Record<string, unknown>;
  const problems: string[] = [];
  const isTemplate = dir.startsWith("templates/");

  if (!isString(g.slug) || !SLUG_PATTERN.test(g.slug)) problems.push("slug must be lowercase letters, digits and hyphens");
  else if (!isTemplate && dir !== `games/${g.slug}`) problems.push(`slug "${g.slug}" must match its folder name`);
  for (const key of ["title", "description", "controls"] as const) {
    if (!isString(g[key])) problems.push(`${key} must be a non-empty string`);
  }
  if (g.status !== "draft" && g.status !== "live") problems.push('status must be "draft" or "live"');
  if (isTemplate && g.status !== "draft") problems.push("templates must stay drafts");
  if (g.released !== null && !(typeof g.released === "string" && DATE.test(g.released))) {
    problems.push("released must be YYYY-MM-DD or null");
  }
  if (g.status === "live" && g.released === null) problems.push("a live game needs a released date");
  const platforms = g.platforms;
  if (!Array.isArray(platforms) || platforms.length === 0 || !platforms.every((p) => PLATFORMS.includes(p))) {
    problems.push(`platforms must be a non-empty list of ${PLATFORMS.join(", ")}`);
  }
  if (typeof g.color !== "string" || !/^#[0-9a-f]{6}$/i.test(g.color)) problems.push("color must be #rrggbb");
  if (typeof g.vrekIssue !== "string" || !/^iss-[a-z0-9]{7}$/.test(g.vrekIssue)) problems.push("vrekIssue must be a Vrek issue id");

  if (problems.length > 0) throw new CatalogError(`${file}:\n  - ${problems.join("\n  - ")}`);
  return { ...(g as unknown as Omit<Game, "dir" | "hasThumbnail">), dir, hasThumbnail };
}

/** Releases go out on Eastern time: a game dated 2026-12-18 goes live just after midnight there. */
export const RELEASE_TIME_ZONE = "America/New_York";

/** Today's date (YYYY-MM-DD) in the release time zone. */
export function releaseDay(now: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: RELEASE_TIME_ZONE, year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
}

/** Whether a game is out on `today`: live, and its release date reached. */
export const isOut = (game: Game, today: string): boolean => game.status === "live" && game.released !== null && game.released <= today;

/** Released games newest first, then scheduled ones by date, then drafts by title. */
export function sortGames(games: readonly Game[]): Game[] {
  const rank = (g: Game) => (g.status === "draft" ? 2 : g.scheduled ? 1 : 0);
  return [...games].sort(
    (a, b) =>
      rank(a) - rank(b) ||
      (rank(a) === 1 ? (a.released ?? "").localeCompare(b.released ?? "") : (b.released ?? "").localeCompare(a.released ?? "")) ||
      a.title.localeCompare(b.title),
  );
}

/** Repo-relative folders under games/ and templates/ that have a game.json. */
export function findGameDirs(root: string): string[] {
  return ["games", "templates"].flatMap((parent) => {
    const path = join(root, parent);
    if (!existsSync(path)) return [];
    return readdirSync(path)
      .sort()
      .map((name) => `${parent}/${name}`)
      .filter((dir) => existsSync(join(root, dir, "game.json")));
  });
}

/**
 * Reads and validates every game.json. Without `includeDrafts` only games that are out on `today` are kept: drafts
 * and scheduled games (live, dated later) are left out. With it, scheduled games are kept and marked.
 */
export function loadCatalog(root: string, { includeDrafts, today = releaseDay() }: { includeDrafts: boolean; today?: string }): Game[] {
  const games = findGameDirs(root).map((dir) => {
    const file = join(root, dir, "game.json");
    let raw: unknown;
    try {
      raw = JSON.parse(readFileSync(file, "utf8"));
    } catch (error) {
      throw new CatalogError(`${dir}/game.json: not valid JSON (${(error as Error).message})`);
    }
    const thumbnail = join(root, dir, "thumbnail.png");
    const hasThumbnail = existsSync(thumbnail);
    if (hasThumbnail && statSync(thumbnail).size > MAX_THUMBNAIL_BYTES) {
      throw new CatalogError(`${dir}/thumbnail.png is over ${MAX_THUMBNAIL_BYTES / 1024} KB`);
    }
    const game = parseGame(raw, dir, hasThumbnail);
    return game.status === "live" && !isOut(game, today) ? { ...game, scheduled: true } : game;
  });
  const slugs = new Set<string>();
  for (const game of games) {
    if (slugs.has(game.slug)) throw new CatalogError(`two games use the slug "${game.slug}"`);
    slugs.add(game.slug);
  }
  return sortGames(includeDrafts ? games : games.filter((g) => isOut(g, today)));
}
