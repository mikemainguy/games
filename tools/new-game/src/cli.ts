// pnpm new-game <slug> [--title "Title"] [--issue iss-xxxxxxx] [--no-install]
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { DEFAULT_VREK_URL, createVrekClient } from "@tools/vrek-snapshot/client";
import { newGame } from "./new-game.ts";

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: { title: { type: "string" }, issue: { type: "string" }, "no-install": { type: "boolean" } },
});
const slug = positionals[0];
if (!slug) {
  console.error('Usage: pnpm new-game <slug> [--title "Title"] [--issue iss-xxxxxxx] [--no-install]');
  process.exit(1);
}

const root = fileURLToPath(new URL("../../../", import.meta.url));
const now = new Date();
const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;

try {
  const game = await newGame({
    root,
    slug,
    title: values.title,
    issue: values.issue,
    today,
    vrek: values.issue ? undefined : createVrekClient(process.env.VREK_URL ?? DEFAULT_VREK_URL, fetch, "new-game"),
  });
  console.log(`✓ Created ${game.dir} ("${game.title}"), ${game.createdIssue ? "opened" : "linked"} Vrek ${game.issue}`);
  if (!values["no-install"]) {
    const install = spawnSync("pnpm", ["install"], { cwd: root, stdio: "inherit" });
    if (install.status !== 0) process.exit(install.status ?? 1);
  }
  console.log(`
Next:
  1. Write ${game.dir}/SPEC.md (it must fit one week).
  2. Replace the template's code in ${game.dir}/src with the game's, keeping the sim/view split.
  3. pnpm check, then pnpm vrek:snapshot before committing.
  4. When it ships: "status": "live" and "released" in ${game.dir}/game.json.`);
} catch (error) {
  console.error(`✗ ${(error as Error).message}`);
  process.exit(1);
}
