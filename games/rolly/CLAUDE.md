# Game: Rolly

Built from SPEC.md: roll a ball over block terraces, jump up tiers, collect every coin against the clock. Read `docs/framework/` for the packages it uses.

**Game files:** `src/sim/levels.ts` (the three levels: edit layouts here), `level.ts` (parsing, grid maths, which moves are possible), `outline.ts` (the exact rounded shape: corners seen from above, then lips and fillets), `heights.ts` (it sampled for the physics heightfield), `patches.ts` (the mesh layout: corner squares, edge strips and flat rest, lined up with the blocks), `geometry.ts` (the visible mesh on that layout), `terrain.ts` (the heightfield body and mesh), `ball.ts` (rolling, jumping, respawn), `world.ts` (coins, clock, phases). `src/view/controls.ts` turns screen directions into world ones for the fixed isometric camera (with `@g/shell`'s `screenToWorld`); held keys, pause, overlays, saved bests and URL switches come from `@g/shell`; `screens.ts` decides which overlay shows (start, paused, complete) and writes the level-complete card; `progress.ts` and `levelKeys.ts` handle unlocks, best times and level keys; `sky.ts` is the twilight skybox (`@g/materials`); `spin.ts` gives each coin its spin; `ballLook.ts` paints soft patches on the ball so its rolling shows; `tuning.ts` reads `?corner=` for trying corner radii. `inspect.ts` is a developer view of the terrain mesh: M cycles wireframe and normals-as-colours. `zoom.ts`: the wheel, a trackpad pinch, or + / - zoom the fixed camera; 0 resets. Phones: `tilt.ts` (sensor maths), `lift.ts` (lift-to-jump), `motion.ts` (sensor events → tilt and jump); `controls.ts` `combineInput` merges keys and tilt. `test/bots.ts` has the scripted players, including one that plans a path over the grid.

## Layout

| Path | What goes there | Rules |
|---|---|---|
| `src/sim/` | Game state, rules, physics bodies, win/lose | Headless and deterministic: no rendering, no real time, no `Math.random`, no imports from `src/view` (lint enforces). Babylon nodes, `MeshBuilder` and `PhysicsAggregate` are fine. |
| `src/sim/rules.ts` | Pure decisions over plain numbers | No Babylon, so they test in isolation |
| `src/sim/input.ts` | The per-tick `Input` type | The sim only ever sees this, never devices |
| `src/view/` | Camera, lights, materials, keyboard/touch → `Input`, HUD | Standard Babylon only (`ArcRotateCamera`, `StandardMaterial`…); no game rules |
| `src/view/main.ts` | Browser wiring only | Excluded from coverage, so keep logic out of it |
| `test/` | Vitest, headless | Sim tests via `@g/testing`; coverage ≥90% |
| `SPEC.md` | What the game is: the spec it was built from | Keep it current; scope cuts go here |
| `game.json` | The portal card: slug, title, status, release date… | See docs/framework/portal.md. Set `status: "live"` and `released` when it ships. |
| `thumbnail.png` | Optional card image | ≤100 KB; otherwise a title card is generated |
| `assets.manifest.json` | Assets in R2 | Empty until the game uses assets |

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
