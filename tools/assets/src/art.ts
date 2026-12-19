// Source art in git (pri-qvkqcvq, dec-7r8srs4): each game's .blend files and the textures they use live in
// games/<slug>/art/, committed. Plain git, so pnpm check keeps them small enough for it and free of Blender's backups.
import { readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";

/** The largest source file plain git takes here (bytes). GitHub warns at 50 MB and refuses 100 MB; past this, ask about LFS. */
export const ART_LIMIT = 25 * 1024 * 1024;
/** Blender's numbered backups (elf.blend1, elf.blend12) and its save-in-progress files (elf.blend@). */
const BACKUP = /\.blend(\d+|@)$/i;

export interface ArtFile {
  path: string;
  bytes: number;
}

/** What's wrong with a set of source-art files, one line each; empty when nothing is. */
export function artProblems(files: readonly ArtFile[]): string[] {
  return files.flatMap((f) => {
    if (BACKUP.test(f.path)) return [`${f.path} is a Blender backup: delete it (backups are gitignored)`];
    if (f.bytes > ART_LIMIT) {
      const mb = (f.bytes / 1024 / 1024).toFixed(1);
      return [`${f.path} is ${mb} MB, over the ${ART_LIMIT / 1024 / 1024} MB limit for source art in plain git: shrink it, or ask about Git LFS (dec-7r8srs4)`];
    }
    return [];
  });
}

/** Every file under each games/<slug>/art/ folder in the repo at `root`, with paths relative to it. */
export function findArt(root: string): ArtFile[] {
  const games = join(root, "games");
  const walk = (dir: string): string[] =>
    readdirSync(dir).flatMap((n) => {
      const p = join(dir, n);
      return statSync(p).isDirectory() ? walk(p) : [p];
    });
  return readdirSync(games)
    .map((slug) => join(games, slug, "art"))
    .filter((dir) => statSync(dir, { throwIfNoEntry: false })?.isDirectory())
    .flatMap(walk)
    .map((p) => ({ path: relative(root, p), bytes: statSync(p).size }));
}
