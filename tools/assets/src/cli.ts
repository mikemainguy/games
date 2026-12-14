// `pnpm assets:sync <slug> [--all]` and `pnpm assets:pull <slug>` (iss-aqq2ez1). The command-line wrapper:
// the decisions are in manifest.ts, tested. Uploads and downloads go through wrangler, logged in on this machine.
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { BUCKET, type Manifest, type ScannedFile, formatManifest, holdsKey, parseManifest, plan } from "./manifest.ts";

const root = fileURLToPath(new URL("../../../", import.meta.url));
const [command, slug, ...flags] = process.argv.slice(2);
if ((command !== "sync" && command !== "pull") || !slug || !/^[a-z0-9-]+$/.test(slug)) {
  console.error("Usage: pnpm assets:sync <slug> [--all] | pnpm assets:pull <slug>");
  process.exit(2);
}
const game = join(root, "games", slug);
const folder = join(game, "assets");
const manifestPath = join(game, "assets.manifest.json");
const cache = join(game, ".asset-cache");
const previous: Manifest = existsSync(manifestPath) ? parseManifest(readFileSync(manifestPath, "utf8")) : { assets: [] };

/** Runs wrangler from the portal, where it's installed, against the real (remote) bucket. */
const wrangler = (...args: string[]) => {
  const run = spawnSync("pnpm", ["exec", "wrangler", ...args, "--remote"], { cwd: join(root, "apps/portal"), stdio: "inherit" });
  if (run.status !== 0) throw new Error(`wrangler ${args.slice(0, 3).join(" ")} failed`);
};

if (command === "pull") {
  for (const f of previous.assets) {
    const to = join(cache, f.key);
    const cached = existsSync(to);
    if (cached && holdsKey(readFileSync(to), f.key)) continue; // only what its hash says: an empty or cut-off file is fetched again
    mkdirSync(dirname(to), { recursive: true });
    // Into a .part first: wrangler writes its file even when the download fails, so only a checked file takes the name.
    const part = `${to}.part`;
    try {
      wrangler("r2", "object", "get", `${BUCKET}/${f.key}`, "--file", part);
      if (!holdsKey(readFileSync(part), f.key)) throw new Error(`${f.name}: what R2 sent doesn't match its hash`);
      renameSync(part, to);
    } finally {
      rmSync(part, { force: true });
    }
    console.log(`${cached ? "↻" : "↓"} ${f.name}${cached ? " (the cached copy didn't match its hash)" : ""}`);
  }
  console.log(`${previous.assets.length} assets in ${relative(root, cache)}`);
  process.exit(0);
}

const walk = (dir: string): string[] =>
  readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    if (n.startsWith(".")) return [];
    return statSync(p).isDirectory() ? walk(p) : [p];
  });
if (!existsSync(folder)) {
  console.error(`No ${relative(root, folder)}/: put the game's binary assets there (it's gitignored).`);
  process.exit(1);
}
const scanned: ScannedFile[] = walk(folder).map((p) => {
  const bytes = readFileSync(p);
  return { name: relative(folder, p).split(sep).join("/"), sha256: createHash("sha256").update(bytes).digest("hex"), bytes: bytes.length };
});
const result = plan(previous, scanned, { all: flags.includes("--all") });
writeFileSync(manifestPath, formatManifest(result.manifest));
if (result.undocumented.length > 0) {
  console.error(`Fill in "source" and "license" in ${relative(root, manifestPath)} for: ${result.undocumented.join(", ")}`);
  console.error("Nothing was uploaded: the repo is public, so every asset says where it came from. Then run this again.");
  process.exit(1);
}
for (const f of result.upload) {
  wrangler("r2", "object", "put", `${BUCKET}/${f.key}`, "--file", join(folder, f.name), "--content-type", f.type);
  console.log(`↑ ${f.name} → ${f.key}`);
}
console.log(`${result.manifest.assets.length} assets, ${result.upload.length} uploaded; commit ${relative(root, manifestPath)}`);
