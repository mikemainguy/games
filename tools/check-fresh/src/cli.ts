// Runs before a game's dev server (its "dev" script). Warns and always exits 0: it never blocks work.
import { spawnSync } from "node:child_process";
import { type GitRunner, gatherFacts } from "./facts.ts";
import { formatWarnings, freshnessWarnings } from "./warnings.ts";

const git: GitRunner = (args, timeoutMs) => {
  const result = spawnSync("git", args, {
    encoding: "utf8",
    timeout: timeoutMs,
    // Never wait on a password or passphrase prompt.
    env: { ...process.env, GIT_TERMINAL_PROMPT: "0", GIT_SSH_COMMAND: "ssh -o BatchMode=yes" },
  });
  return { ok: result.status === 0, stdout: result.stdout ?? "" };
};

try {
  const message = formatWarnings(freshnessWarnings(gatherFacts(git)));
  if (message) console.warn(message);
} catch {
  // Not a git checkout, or git is missing: nothing to compare against.
}
