import type { GitFacts } from "./facts.ts";

/** Most dirty paths to list before summarising the rest. */
const LIST_LIMIT = 5;

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

/** Plain-language warnings for a checkout that may not match what is merged. Empty when all is well. */
export function freshnessWarnings(facts: GitFacts): string[] {
  const warnings: string[] = [];
  const stale = facts.fetched ? "" : " (origin couldn't be reached; this is as of the last fetch)";
  if (facts.behind) {
    warnings.push(
      facts.branch === "main"
        ? `This checkout is ${plural(facts.behind, "commit")} behind origin/main${stale}: you'd be running old code. Run \`git pull && pnpm install\`.`
        : `${facts.branch === "HEAD" ? "This detached checkout" : `Branch ${facts.branch}`} is ${plural(facts.behind, "commit")} behind origin/main${stale}: merged work is missing here. Merge or rebase it, then \`pnpm install\`.`,
    );
  }
  if (facts.branch === "main" && facts.ahead) {
    warnings.push(`main has ${plural(facts.ahead, "local commit")} not on origin: push them, or move them to a branch.`);
  }
  if (facts.dirty.length > 0) {
    const paths = facts.dirty.slice(0, LIST_LIMIT).map((line) => line.slice(3));
    const more = facts.dirty.length > LIST_LIMIT ? `, and ${facts.dirty.length - LIST_LIMIT} more` : "";
    warnings.push(
      `Uncommitted work: ${paths.join(", ")}${more}. It exists only in this folder; commit it on a branch so it can't drift from what's merged.`,
    );
  }
  return warnings;
}

/** The warnings as one block for the terminal, or "" when there are none. */
export function formatWarnings(warnings: readonly string[]): string {
  if (warnings.length === 0) return "";
  return ["", "⚠  check-fresh: this checkout may not match what's merged", ...warnings.map((w) => `   • ${w}`), ""].join("\n");
}
