// pnpm vrek:snapshot — export the Vrek log and regenerate docs/vrek/*.md.
// pnpm vrek:snapshot --check — offline: are the committed snapshots at the committed log's seq?
import { fileURLToPath } from "node:url";
import { checkSnapshots } from "./freshness.ts";
import { writeSnapshots } from "./snapshot.ts";
import { DEFAULT_VREK_URL, createVrekClient } from "./vrek.ts";

const root = fileURLToPath(new URL("../../../", import.meta.url));

if (process.argv.includes("--check")) {
  const problems = checkSnapshots(root);
  for (const problem of problems) console.error(`✗ ${problem}`);
  if (problems.length === 0) console.log("✓ Vrek snapshots match the committed log");
  process.exitCode = problems.length === 0 ? 0 : 1;
} else {
  const { seq, files } = await writeSnapshots(root, createVrekClient(process.env.VREK_URL ?? DEFAULT_VREK_URL));
  console.log(`✓ Exported the Vrek log and wrote ${files.join(", ")} at seq ${seq}`);
}
