# Framework: start here

Read this first when building or changing a game. Every game is a Babylon.js scene with physics from rapierphysicsplugin, split into a headless **sim** and a **view**. It's tested in Node and deployed to Cloudflare Pages.

## Building a new game

1. `pnpm new-game <slug> [--title "Title"] [--issue iss-xxxxxxx]` copies `templates/game` to `games/<slug>`, renames it, writes `SPEC.md` from `specs/_TEMPLATE.md`, opens the game's Vrek issue (or links `--issue`), adds the game to the portal as a draft, and runs `pnpm install`. Needs Vrek running unless `--issue` is given.
2. Fill in the spec (it must fit one week), or build from the spec you were given.
3. Replace the template's sim and view with the game's, keeping the same shape. `templates/game` is the working example of everything below. Read its `CLAUDE.md`.
4. Write the tests from the spec's test plan, then `pnpm check`.
5. When it ships, set `status: "live"` and `released` in `game.json` (see [portal.md](portal.md)).

## Running a game locally

`pnpm --filter @game/<slug> dev` from your checkout. It first runs `tools/check-fresh`, which warns (and never blocks) if the checkout is behind `origin/main` or has uncommitted code. In either case you'd be running something other than what's merged; fix it with `git pull && pnpm install`, or by committing the work (pri-7d33t1c). Open the URL Vite prints, plus `games/<slug>/`.

## Shipping work in progress

Work goes to `main` in small steps, not on long-lived branches (pri-7d33t1c, dec-j3y1m43). Keep unfinished work out of players' way with:
- **Drafts:** a game with `"status": "draft"` in `game.json` is built and testable, but the production portal hides it.
- **Switches:** URL parameters read in `src/view` (see `seedFromUrl` in `games/teeter/src/view/tuning.ts`, or `?corner=` in Rolly), or options that default off. Remove the switch once the feature is the default.
- **Separate packages or modules:** new framework code lands in its own `packages/<name>` or file, and nothing imports it until it's ready.

## Packages

| Package | Side | What it gives you | Doc |
|---|---|---|---|
| `@g/core` | sim | `createRng(seed)`, `createFixedStepper`, `createStateMachine`, `createEventBus` | [core.md](core.md) |
| `@g/physics` | sim | `initPhysics()`, `enablePhysics(scene, rapier, { stepMs })` → `physics.step()` | [physics.md](physics.md) |
| `@g/render` | view | `createGameLoop({ scene, stepper, step })`: real time → ticks → render | [render.md](render.md) |
| `@g/materials` | view | `makeMaterial(scene, "polishedGold", { tint, seed, scale })`: 20 procedural PBR/toon presets; `createSkyEnvironment(scene)` for reflections | [materials.md](materials.md) |
| `@g/shell` | view | The browser shell games share: `screenToWorld`, `createHeldKeys`, `isPauseKey`, touch controls (`createThumbStick`, `createHoldButton`), `createOverlays`, `pauseWhenHidden`, `createBest`, `numberParam`/`seedParam` switches, and `shell.css` | [shell.md](shell.md) |
| `@g/assets` | view | `createAssets(manifest)` → `.url(name)`, `.preload()`; `loadMesh` / `tryLoadMesh(scene, assets, name)`: binary assets from R2 by name; `pnpm assets:sync <slug>` uploads | [assets.md](assets.md) |
| `@g/audio` | view | `createGameSound()` → `.unlock()` from the start button, `.setRunning(running)` each frame; `createMusic(engine, url)`: a looped track with no gap at the loop | [audio.md](audio.md) |
| `@g/testing` | tests | `createHeadlessScene`, `runTicks`, `scriptInputs`, `poseOf`, `assertDeterministic`, `keyEvent`, `pointerEvent` | [testing.md](testing.md) |
| `apps/portal` | site | The launcher: game cards, each game served at `/games/<slug>/`, the material gallery at `/materials/` (`apps/gallery`), and the model viewer at `/models/` (`apps/models`) | [portal.md](portal.md) |
| CI deploy | ops | Every green push to main deploys the portal to Cloudflare (static assets, plus a script for `/assets/*` from R2) | [deploy.md](deploy.md) |
| `@g/config` | tooling | Shared tsconfig, ESLint (boundary rules), Vitest (90% coverage), Vite | [README](../../packages/config/README.md) |

Everything else is **standard Babylon** (pri-1frjy3q): `MeshBuilder`, `PhysicsAggregate`, `ArcRotateCamera`, `StandardMaterial` and so on. Babylon's own docs and the plugin's USAGE.md (it's a Havok drop-in) apply unchanged.

## Rules and principles

The working rules, the principles behind them and the decisions in force live in **Vrek**: `vrek_render_doc doc-048zs11` (Framework guide). Without Vrek, read the generated snapshot [docs/vrek/framework-guide.md](../vrek/framework-guide.md). Lint enforces the core ones: `src/sim` doesn't render, is deterministic and never imports `src/view`, and games never import each other.

## Not built yet

Tilt input and Teeter's drag-to-move (each lives in one game so far), XR, multiplayer (`@g/net`), leaderboards and cloud saves (saved bests on the device are in `@g/shell`). Each is added when the first game needs it (dec-fyxzczm). Until then, a game does it locally in its own `src/view`.
