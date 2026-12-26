# Game: Overweight

Built from SPEC.md. Scaffolded from templates/game: until it's replaced, the code in src/ and test/ is still the template's Roll to the Pad. Read `docs/framework/` for the packages it uses.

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
| `ELF_MODEL.md`, `scripts/elf_*.py` | The elf's rigged Blender model (`art/elf.blend`, the source, in git) and its GLB export | `ELF_MODEL.md` is the contract: bone, socket and clip names the game reads, sizes from the sim. Export with `scripts/elf_export.py`, which checks it first. |
| `assets.manifest.json` | Assets in R2: `elf.glb` and `props.glb` | Put files in `assets/` (gitignored) and run `pnpm assets:sync <slug>` ([docs/framework/assets.md](../../docs/framework/assets.md)). After editing `art/elf.blend`, export it again and sync. |
| `PROPS_MODEL.md`, `scripts/props_*.py` | The workshop's fixed props (`art/props.blend`, the source, in git): the lantern, the bell and the cuckoo clock's case, and their GLB export | `PROPS_MODEL.md` is the contract: root names, origins, facing and `Prop_<look>` materials. Export with `scripts/props_export.py`. |
| `src/view/workshop/` | The toy-workshop look, behind `?look=new` (dec-9s71jy8) | `looks.ts` is the painter (every part's material by the name dress.ts paints with); `light.ts` the lamp, shadows and post-processing; `shapes.ts` the loads' shapes over their unit boxes; `decor.ts`, `liftDecor.ts` set dressing (no physics); `props.ts` places props from props.glb, falling back to code-built ones; `dressWorkshop.ts` puts it together over `dressRoom`. View only: the sim's boxes are unchanged. |
| `src/view/glbElf.ts`, `elfClips.ts` | The rigged elf, behind `?elf=glb` | `elfClips.ts` picks the clip from what the elf is doing (pure, tested); `glbElf.ts` cross-fades them with `@g/render`. Without the switch or the file, `elf.ts` draws the primitive elf. |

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
