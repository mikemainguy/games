import { cpSync, readFileSync, writeFileSync } from "node:fs";
import { join, relative, sep } from "node:path";

export const TEMPLATE_DIR = "templates/game";

/** Never copied from the template: build output, installs, and its own spec (a fresh one is written). */
const SKIP_DIRS = new Set(["node_modules", "dist", "coverage", ".turbo"]);
const SKIP_FILES = new Set(["SPEC.md"]);

export interface GameIdentity {
  slug: string;
  title: string;
}

/** "push-ball" → "Push Ball". */
export function titleFromSlug(slug: string): string {
  return slug
    .split("-")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

/** Copies the template to games/<slug>, leaving out installs, builds and the template's spec. */
export function copyTemplate(root: string, slug: string): string {
  const from = join(root, TEMPLATE_DIR);
  const dir = `games/${slug}`;
  cpSync(from, join(root, dir), {
    recursive: true,
    filter: (src) => {
      const rel = relative(from, src);
      if (rel === "") return true;
      const parts = rel.split(sep);
      return !parts.some((part) => SKIP_DIRS.has(part)) && !(parts.length === 1 && SKIP_FILES.has(rel));
    },
  });
  return dir;
}

const editJson = (path: string, edit: (data: Record<string, unknown>) => void) => {
  const data = JSON.parse(readFileSync(path, "utf8")) as Record<string, unknown>;
  edit(data);
  writeFileSync(path, `${JSON.stringify(data, null, 2)}\n`);
};

const editText = (path: string, edit: (text: string) => string) => writeFileSync(path, edit(readFileSync(path, "utf8")));

/** Gives the copied template the new game's identity: package name, game.json, page title, CLAUDE.md heading. */
export function renameGame(gameDir: string, { slug, title }: GameIdentity, vrekIssue: string): void {
  editJson(join(gameDir, "package.json"), (pkg) => {
    pkg.name = `@game/${slug}`;
    pkg.description = `${title}: a game built from games/${slug}/SPEC.md.`;
  });
  editJson(join(gameDir, "game.json"), (game) => {
    game.slug = slug;
    game.title = title;
    game.description = `${title}: describe the game in one sentence (shown on the portal card).`;
    game.status = "draft";
    game.released = null;
    game.vrekIssue = vrekIssue;
  });
  editText(join(gameDir, "index.html"), (html) => html.replace(/<title>[^<]*<\/title>/, `<title>${escapeHtml(title)}</title>`));
  // Replace the template's heading and intro paragraph; the rest of CLAUDE.md applies to every game.
  editText(join(gameDir, "CLAUDE.md"), (md) =>
    md.replace(
      /^# .*\n\n[^\n]*\n/,
      `# Game: ${title}\n\nBuilt from SPEC.md. Scaffolded from templates/game: until it's replaced, the code in src/ ` +
        "and test/ is still the template's Roll to the Pad. Read `docs/framework/` for the packages it uses.\n",
    ),
  );
}

const escapeHtml = (text: string) => text.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

/** Fills the spec template's header for this game. `today` (YYYY-MM-DD) starts the spec-to-live clock. */
export function renderSpec(template: string, { slug, title }: GameIdentity, today: string): string {
  return template
    .replace(/^# <Title>$/m, `# ${title}`)
    .replace("`<slug>`", `\`${slug}\``)
    .replace(/(\*\*Spec written:\*\*) YYYY-MM-DD/, `$1 ${today}`);
}

export function writeSpec(root: string, gameDir: string, game: GameIdentity, today: string): void {
  const template = readFileSync(join(root, "specs/_TEMPLATE.md"), "utf8");
  writeFileSync(join(root, gameDir, "SPEC.md"), renderSpec(template, game, today));
}

/** Adds the game to apps/portal's devDependencies (sorted), so Turbo builds it before the portal. */
export function addToPortal(root: string, slug: string): void {
  editJson(join(root, "apps/portal/package.json"), (pkg) => {
    const deps = { ...(pkg.devDependencies as Record<string, string>), [`@game/${slug}`]: "workspace:*" };
    pkg.devDependencies = Object.fromEntries(Object.entries(deps).sort(([a], [b]) => a.localeCompare(b)));
  });
}
