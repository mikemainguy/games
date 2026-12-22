# Game: Roll to the Pad (template)

This folder is a complete small game and the starting point for every new one. Read `docs/framework/` for the packages it uses.

## Layout

| Path | What goes there | Rules |
|---|---|---|
| `src/sim/` | Game state, rules, physics bodies, win/lose | Headless and deterministic: no rendering, no real time, no `Math.random`, no imports from `src/view` (lint enforces). Babylon nodes, `MeshBuilder` and `PhysicsAggregate` are fine. |
| `src/sim/rules.ts` | Pure decisions over plain numbers | No Babylon, so they test in isolation |
| `src/sim/input.ts` | The per-tick `Input` type | The sim only ever sees this, never devices |
| `src/view/` | Camera, lights, materials, keyboard/touch → `Input`, HUD | Standard Babylon (`ArcRotateCamera`, `StandardMaterial`…), plus `@g/materials` for procedural materials (docs/framework/materials.md) and `@g/shell` for keys, touch controls, pause, overlays, saved bests, URL switches and the page CSS (docs/framework/shell.md); no game rules |
| `src/view/main.ts` | Browser wiring only | Excluded from coverage, so keep logic out of it |
| `test/` | Vitest, headless | Sim tests via `@g/testing`; coverage ≥90% |
| `SPEC.md` | What the game is: the spec it was built from | Keep it current; scope cuts go here |
| `game.json` | The portal card: slug, title, status, release date… | See docs/framework/portal.md. Set `status: "live"` and `released` when it ships. |
| `thumbnail.png` | Optional card image | ≤100 KB; otherwise a title card is generated |
| `art/` | Source art: .blend files and the textures they use | Committed: source art is source code (pri-qvkqcvq). Originals only, since the repo is public; licensed packs stay untracked in the root `media/`. No file over 25 MB, no `.blend1` backups (`pnpm check` checks). |
| `assets.manifest.json` | Assets in R2 | Empty until the game uses assets: put files in `assets/` (gitignored) and run `pnpm assets:sync <slug>` ([docs/framework/assets.md](../../docs/framework/assets.md)) |

## How a tick works

`createGameLoop` (`@g/render`) turns real time into fixed ticks. Each tick, `world.step(tick, input)` applies input, calls `physics.step()` once, then applies the rules. Randomness comes only from `createRng(seed)`.

## Testing

- Play the sim with scripted players: see `test/world.test.ts`. Every game needs a test that wins, one that loses, and `assertDeterministic`.
- Keep scripted players stateful-per-run (a factory), and guard that something moved.
- `test/view.test.ts` is the smoke test: it dresses the world and runs frames through the real game loop on `NullEngine`.

## Commands

`pnpm test`, `pnpm lint`, `pnpm typecheck`, `pnpm build` (from this folder), or `pnpm check` from the repo root.

## Keep files small

Each file has one job and stays well under 200 lines (pri-9t8ezmh). Split a file before it grows past that.
