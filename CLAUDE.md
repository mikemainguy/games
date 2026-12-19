# Games monorepo

One original browser game per week, built with Babylon.js and rapierphysicsplugin, deployed to Cloudflare, on a shared framework.

## Plans and guidance live in Vrek

Vrek is the source of truth for goals, principles, decisions, the plan and the working rules. Repo Markdown is a fallback.

- **With Vrek tools:** start with `vrek_ready`. Read `vrek_render_doc doc-048zs11` (Framework guide) before designing, and `doc-ncy1dg6` (Plan) for status. Record decisions, issues and evidence in Vrek. After changing Vrek, run `pnpm vrek:snapshot` before committing.
- **Without Vrek tools:** read `docs/vrek/framework-guide.md` and `docs/vrek/plan.md`. These are generated snapshots: never edit them. Write anything you would have recorded in Vrek to `docs/vrek/INBOX.md`.

## Where work lives: mainline, in git (pri-7d33t1c, dec-j3y1m43)

- **Push to `main` by default.** Work in your own worktree, never in the user's checkout (`~/WebstormProjects/games`). When `pnpm check` passes, rebase onto `origin/main` and run `git push origin HEAD:main`. If main has moved, fetch, rebase, re-check and push again. Never force-push.
- **Ship unfinished work dark, not on a branch.** A game stays `"status": "draft"` until it's ready. New behaviour goes behind an off-by-default switch (a URL parameter like `?seed=`, or an option). New code goes into its own workspace package or module until something uses it. Remove the switch in the change that makes the feature the default.
- **Source art is source code (pri-qvkqcvq, dec-7r8srs4).** Commit a game's original .blend files, and the textures they use (relative paths), to `games/<slug>/art/`. Only exported runtime files (GLB, audio) go to R2 through `assets/`. Licensed third-party packs stay untracked in `media/`, because the repo is public. Plain git, no LFS: `pnpm check` fails on an art file over 25 MB or a Blender backup. Once a .blend is committed it's the source, and a script that generated it is optional.
- **Never update dependencies yourself (pri-b0a4wnb).** Don't bump a pinned version, add a package unasked, or tag or publish a release, including the user's own libraries such as rapierphysicsplugin. Call the upgrade out (package, version, what's waiting on it) so the user can manage it in a session of their own. Work that needs it waits on a branch.
- **Check dependencies once a day (pri-5ca6bpk).** If `vrek_findings` has no dependency check dated today, run `pnpm -r outdated`, `pnpm audit` and `npm view @rapierphysicsplugin/client version --prefer-online`. Record the result as a finding that supersedes yesterday's, and tell the user what's behind. Report only: don't upgrade.
- **Branch and open a PR only** for risky changes (framework APIs that touch every shipped game), when another session may be changing the same files, work waits on a dependency upgrade, or the user asks.
- **End every session with everything pushed.** Uncommitted or unpushed work is a bug.
- **Say where to run it.** After a push to main: `git pull && pnpm install` in the user's checkout. For a branch: the worktree path.
- If you find uncommitted work in the user's checkout, don't build on it in place. Tell the user, and offer to commit it.
- The user works on `main` directly. Every game's `dev` script runs `tools/check-fresh` first, which warns when the checkout is behind `origin/main`, has unpushed commits, or holds uncommitted code.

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
