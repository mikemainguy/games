/** What check-fresh learns from git. */
export interface GitFacts {
  /** Current branch, or "HEAD" when detached. */
  branch: string;
  /** Commits on origin/main that this checkout lacks, and the reverse; null if unknown. */
  behind: number | null;
  ahead: number | null;
  /** Whether origin could be reached just now; if not, counts use the last fetch. */
  fetched: boolean;
  /** Uncommitted or untracked paths under the code folders (git status --porcelain lines). */
  dirty: string[];
}

export type GitRunner = (args: string[], timeoutMs: number) => { ok: boolean; stdout: string };

/** Code lives here; anything else (editor folders, local MCP config) is the user's own business. */
export const CODE_FOLDERS = ["apps", "games", "packages", "templates", "tools", "specs", "docs"];

/** Keeps a dev start fast even on a slow network. */
export const FETCH_TIMEOUT_MS = 4000;

export function gatherFacts(git: GitRunner): GitFacts {
  const branch = git(["rev-parse", "--abbrev-ref", "HEAD"], 2000).stdout.trim() || "HEAD";
  const fetched = git(["fetch", "--quiet", "origin", "main"], FETCH_TIMEOUT_MS).ok;
  const counts = git(["rev-list", "--left-right", "--count", "HEAD...origin/main"], 2000);
  const [ahead, behind] = counts.ok ? counts.stdout.trim().split(/\s+/).map(Number) : [];
  // ":/" anchors each folder at the repo root: the script runs from inside a game's folder.
  const status = git(["status", "--porcelain", "--", ...CODE_FOLDERS.map((f) => `:/${f}`)], 2000);
  return {
    branch,
    ahead: Number.isFinite(ahead) ? (ahead as number) : null,
    behind: Number.isFinite(behind) ? (behind as number) : null,
    fetched,
    dirty: status.ok ? status.stdout.split("\n").filter((line) => line.trim() !== "") : [],
  };
}
