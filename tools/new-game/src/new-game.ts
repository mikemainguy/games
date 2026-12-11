import { existsSync, rmSync } from "node:fs";
import { join } from "node:path";
import { SLUG_PATTERN } from "@g/config/slug";
import type { CallTool } from "@tools/vrek-snapshot/client";
import { type GameIdentity, addToPortal, copyTemplate, renameGame, titleFromSlug, writeSpec } from "./scaffold.ts";

export interface NewGameOptions {
  /** Repo root. */
  root: string;
  slug: string;
  title?: string;
  /** Link an existing Vrek issue instead of creating one. */
  issue?: string;
  /** YYYY-MM-DD: the spec's date, which starts the spec-to-live clock (gol-ya2ggcm). */
  today: string;
  /** Needed unless `issue` is given. */
  vrek?: CallTool;
}

export interface NewGameResult extends GameIdentity {
  dir: string;
  issue: string;
  createdIssue: boolean;
}

const ISSUE_ID = /^iss-[a-z0-9]{7}$/;

export class NewGameError extends Error {}

function issueBody(game: GameIdentity, dir: string, today: string): string {
  return [
    `Spec: ${dir}/SPEC.md, written ${today}. That date starts the spec-to-live clock (gol-ya2ggcm).`,
    "",
    `Scaffolded from templates/game by \`pnpm new-game ${game.slug}\`. The code is still the template's until it's replaced.`,
    "",
    `Done when: the game matches its SPEC.md's must-haves, passes its test plan (pnpm check), and is live on the portal: status "live" and a released date in ${dir}/game.json.`,
  ].join("\n");
}

/**
 * Scaffolds games/<slug>: copy the template, open (or link) its Vrek issue,
 * rename everything, write SPEC.md, and add it to the portal. It checks
 * everything first, and removes the copy if a later step fails.
 */
export async function newGame({ root, slug, title, issue, today, vrek }: NewGameOptions): Promise<NewGameResult> {
  if (!SLUG_PATTERN.test(slug)) throw new NewGameError(`"${slug}" is not a valid slug: use lowercase letters, digits and single hyphens`);
  const dir = `games/${slug}`;
  if (existsSync(join(root, dir))) throw new NewGameError(`${dir} already exists`);
  if (issue !== undefined && !ISSUE_ID.test(issue)) throw new NewGameError(`"${issue}" is not a Vrek issue id (iss-xxxxxxx)`);
  if (issue === undefined && !vrek) throw new NewGameError("Vrek is needed to open the game's issue; pass --issue to link an existing one");
  const game: GameIdentity = { slug, title: title?.trim() || titleFromSlug(slug) };

  // Fail before touching files if Vrek is down.
  if (issue === undefined) await vrek!("vrek_list", { kind: "goal", limit: 1 });

  try {
    copyTemplate(root, slug);
    let issueId = issue;
    if (issueId === undefined) {
      const created = await vrek!<{ id: string }>("vrek_add_issue", {
        title: `Build ${game.title} (${dir})`,
        body: issueBody(game, dir, today),
        tags: [`game:${slug}`],
        serves: ["gol-9dr3g3a", "gol-ya2ggcm"],
        touches: [dir],
      });
      issueId = created.id;
    }
    renameGame(join(root, dir), game, issueId);
    writeSpec(root, dir, game, today);
    addToPortal(root, slug); // last, so a failure above never leaves the portal pointing at a missing game
    return { ...game, dir, issue: issueId, createdIssue: issue === undefined };
  } catch (error) {
    rmSync(join(root, dir), { recursive: true, force: true });
    throw error;
  }
}
