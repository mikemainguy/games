# Game: For Punch

A memorial to Punch, the young macaque at Ichikawa City Zoo who carried a plush orangutan everywhere and died on December 11, 2026. Built from SPEC.md, scaffolded from templates/game. Read `docs/framework/` for the packages it uses.

Keep the tone gentle: no violence, no harsh failure, and the plush is described, never branded (SPEC.md, "Why this game").

## Where things are

- `src/sim/world.ts`: the tick (input → physics → rules) and the phases. `social.ts` holds the startle and groom rules, `troop.ts` the monkeys' legs (seek, climb, hop), `layout.ts` the seeded enclosure as plain numbers.
- Monkeys are spheres in the sim; the view hides them and draws a procedural macaque over each (`src/view/monkeyModel.ts`). Monkeys don't collide with each other (collision groups in `monkey.ts`).
- The sim's wall is a tall invisible barrier; `src/view/decor.ts` draws the low fence, the meadow and the trees.
- The ending (`src/view/ending.ts`) runs on real time after the day ends: dusk, then lanterns. The sim keeps stepping after a win so the troop gathers round Punch.
- `test/bots.ts` has the scripted players; `befriendAll` wins every tested seed without startling anyone.

## Layout

| Path | What goes there | Rules |
|---|---|---|
| `src/sim/` | Game state, rules, physics bodies, win/lose | Headless and deterministic: no rendering, no real time, no `Math.random`, no imports from `src/view` (lint enforces). Babylon nodes, `MeshBuilder` and `PhysicsAggregate` are fine. |
| `src/sim/rules.ts` | Pure decisions over plain numbers | No Babylon, so they test in isolation |
| `src/sim/input.ts` | The per-tick `Input` type | The sim only ever sees this, never devices |
| `src/view/` | Camera, lights, materials, keyboard/touch → `Input`, HUD | Standard Babylon (`ArcRotateCamera`, `StandardMaterial`…), plus `@g/materials` for procedural materials (docs/framework/materials.md) and `@g/shell` for keys, pause, overlays, saved bests, URL switches and the page CSS (docs/framework/shell.md); no game rules |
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
