# Games monorepo

One original browser game per week, built with Babylon.js and rapierphysicsplugin, deployed to Cloudflare, on a shared framework.

## Plans and guidance live in Vrek

Vrek is the source of truth for goals, principles, decisions, the plan and the working rules. Repo Markdown is a fallback.

- **With Vrek tools:** start with `vrek_ready`. Read `vrek_render_doc doc-048zs11` (Framework guide) before designing, and `doc-ncy1dg6` (Plan) for status. Record decisions, issues and evidence in Vrek. After changing Vrek, run `pnpm vrek:snapshot` before committing.
- **Without Vrek tools:** read `docs/vrek/framework-guide.md` and `docs/vrek/plan.md`. These are generated snapshots: never edit them. Write anything you would have recorded in Vrek to `docs/vrek/INBOX.md`.

## Where work lives (pri-7d33t1c)

- **Never build or edit in the user's checkout** (`~/WebstormProjects/games`). It stays on `main`, clean, and changes only by `git pull`. Work in your own worktree on a branch.
- **Finish with the work committed and pushed** (a branch, a PR, or `main` when the user asks). Uncommitted work at the end of a session is a bug.
- **Say where to run it.** Before a merge, give the worktree path. After a merge, tell the user to run `git pull && pnpm install` in their checkout.
- If you find uncommitted work in the user's checkout, don't build on it in place. Tell the user, and offer to commit it on a branch.
- Every game's `dev` script runs `tools/check-fresh` first. It warns when the checkout is behind `origin/main` or holds uncommitted code.

## Code docs (in the repo, next to the code)

- **Start here:** `docs/framework/README.md`, covering the packages and how to build a game.
- **Working example:** `templates/game` (its `CLAUDE.md` and `SPEC.md`).
- **Specs:** `specs/_TEMPLATE.md`; each game has its own `SPEC.md`.

## Layout

`packages/*` (framework, `@g/*`) · `games/<slug>` (`@game/<slug>`) · `templates/game` · `specs/` · `docs/framework/` · `docs/vrek/` (generated) · `tools/` · `apps/portal` (the launcher)

## Commands

- `pnpm check`: lint, typecheck and test everything, including that the Vrek snapshots match `.vrek/log.ndjson`. Run it before every commit.
- `pnpm check:affected`: only packages a change touches. It skips root files such as `docs/vrek/`, so use `pnpm check` before committing.
- `pnpm vrek:snapshot`: export the Vrek log and regenerate `docs/vrek/` (needs Vrek running).
- `pnpm new-game <slug>`: start a new game from the template (see `docs/framework/README.md`).
- `pnpm --filter <name> <script>`: one package.
- Never run the `dev` task.
