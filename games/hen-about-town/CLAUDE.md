# Game: Hen About Town

Mabel the hen runs a day's errands round Puddleford, crossing its roads. Built from SPEC.md (slice 1 of dec-9p1a1zy, iss-r49y1st), scaffolded from templates/game. Read `docs/framework/` for the packages it uses. Cosy and funny: no deaths. A car bumps her, she drops what she carries and her chicks scatter; a car that hits a chick sends it rolling. Her chicks follow her only on foot: a flap stops the line.

## Where things are

- `src/sim/layout.ts`: the town as plain numbers (roads, sidewalks, fences, houses, the pond, where the neighbours and chicks are). Every box is both a physics body and something the view dresses.
- `src/sim/world.ts`: the tick (input → walk/flap → traffic → vehicle bodies → physics → ride/hop → bump → chicks → errands) and its events. `vehicleBodies.ts` makes each vehicle an animated body (its file's collision shell, which `vehicleModels.ts` reads and `main.ts` passes in, or its box), moved to where the traffic put it before each physics step; `ride.ts` sorts her contacts (underfoot: she's on it; at her side: a bump) and hops her off before the edge of town; `hen.ts` carries her at what she stands on (scripted movement, the default), or with `?physics` hands her to `@g/physics`'s puck: impulse-only, non-rolling movement (dec-e6m02rm). A bump in physics movement tumbles her: `tumble.ts` frees the puck to roll and hangs her parts off it with `@g/physics`'s `createRagdoll` (its collision groups keep them off her body and the traffic); `view/ragdollPose.ts` turns her bones with those parts, then blends her back into her clips (dec-8dwxyne). `flight.ts` is the stamina flaps (3, refill on the ground), `traffic.ts` the lanes and drivers (attentive ones stop for her, the rest honk), `signal.ts` the crossing's light cycle, `bump.ts` the knockback, `errands.ts` the delivery chain (letter → seed → pie), `chicks.ts` the following line.
- **Levels live in `src/levels/`** (dec-v724jna): each day is a typed file (`level-1.ts` is the template), listed in order in `index.ts` (`LEVELS`). A level sets the story (title card, each errand's wording and the reply on delivery, the end card), where Mabel starts and her coop door, any number of named roosters and geese (`characters`, each an id errands deliver to), where the lost chicks wait, its items (`items`: each a letter, seed or pie, starting in Mabel's beak, with a character or the coop, at a spot or at one of several spots picked by the day's seed; going to a character, the coop or a spot, where it stays; all out at once unless one waits `after` another's delivery; one carried at a time; `errands.ts` holds the rules; dec-s040t3h), and optional `settings` overrides on top of `src/settings.ts`. The town is the same every day. The day comes from `?level=N` (day 1 otherwise); the end card's "Next day" loads the next by URL, a fresh page, so its overrides apply everywhere; after the last day it's "Another day". `levelProblems` stops a level whose items name nobody, wait after a later item, or that reuses an id. `layout.ts` (`PLACES`, `START`, `CHICK_SPOTS`), `errands.ts`, `hud.ts` and `neighbours.ts` read the current `LEVEL`; a spot's height is the ground under it.
- **Tuning lives in `src/settings.ts`** (`SETTINGS`, dec-a9zceth): every value worth experimenting with (her body, flight, bumps and tumbles, riding, chicks, errands, traffic, the signal, camera, controls, audio) and the start-up switches (`movement`, `debug`). It is the game's real defaults: what's committed ships. In dev, saving it reloads the page. The modules keep their named constants (`WALK_SPEED`, `KINDS`…) but read them from it, so add a new tunable there, not as a bare number. `src/switches.ts` lets the URL win for one run (`?physics`, `?scripted`, `?debug`).
- **Vehicles are the user's car pack** (`car-1.glb`, `car-2.glb`, `truck.glb`, `tractor.glb`), made by `scripts/vehicles.py` in background Blender from the pack's GLBs and palette image in `media/chicken/`: the pack colours parts by UVs into the palette, so the script puts it back and moves the bodywork onto a `paint` material. Each wheel is its own node on its axle: the script takes the pack's own wheel objects by name (`VEHICLES` lists them), makes each tyre a wheel and gives it the rims, hubcaps and axles on its axle, so nothing else spins (its mesh helpers are in `scripts/mesh_parts.py`). The cars come from `Car_a01.glb` and `Car_a02.glb`, the pack .blend's `car_a01_002` and `car_a02_002` exported with their parts still separate objects; the pack's `Car_01.glb` and `Car_02.glb` are each one merged mesh, whose wheels could only be guessed at; the view rolls them by distance travelled (`rolled` in `vehicles.ts`). `src/view/vehicleModels.ts` merges each file's body and each wheel, fits it to the sim's length (`KINDS`) and makes one hidden source per file and paint, which every vehicle instances. Without a file, `vehicles.ts` builds that kind from boxes. Re-run the script after changing the pack, then `pnpm assets:sync hen-about-town`.
- **The animals are the user's GLBs** (`hen.glb`, `rooster.glb`, `goose.glb` in `assets/`, from `media/chicken/` in the user's checkout, exported from their .blend files). `src/view/animalModel.ts` fits them to a height with the skeleton applied (they are Blender exports at armature scale 0.01), and falls back to primitive birds without the files. Her file has no flying clips, so `scripts/hen.py` (background Blender, never saving the .blend) adds `Flap` (one wingbeat from her spread rest pose: up, then down hard, forearms trailing) and `Glide` (wings held out) and exports `hen.glb`. The view plays Flap for `FLAP_MS` after each flap, restarted from wings-up (`AnimalModel.replay`), and Glide in the air (`motion.ts`). What she carries hangs from her `Beak` node (`beakHold.ts` reads where it is and how her head turns; `items.ts` GRIPS say how each thing hangs), and standing with it she plays IdleCarry, not Idle, which pecks. Clips cross-fade through `crossFade.ts`: never more than two weighted, summing to exactly 1, because Babylon collapses a bone's blended rotation otherwise (why Flap once showed only intermittently; iss-vy3y4b5 for Punch).
- Steering is tank-style (`src/view/steering.ts`): Left and Right turn her, Up and Down walk; the camera swings behind her.
- The camera keeps her in sight (`src/view/cameraSight.ts`, dec-a2tka3w): a ray from her to it each frame; anything big in the way (a house, roof, hedge, tree crown, vehicle) brings it in front, or tilts it up over. Small things (pickets, poles, chicks) don't count, and neither do characters (unpickable).
- Shadows: one sun, PCF, an ortho box that follows her. Everything casts except the sky and what lies flat (`FLAT` in `view.ts`). Keep the hemisphere light and the environment's intensity low, or they wash the shadows out.

## Layout

| Path | What goes there | Rules |
|---|---|---|
| `src/sim/` | Game state, rules, physics bodies, win/lose | Headless and deterministic: no rendering, no real time, no `Math.random`, no imports from `src/view` (lint enforces). Babylon nodes, `MeshBuilder` and `PhysicsAggregate` are fine. |
| `src/sim/rules.ts` | Pure decisions over plain numbers | No Babylon, so they test in isolation |
| `src/sim/input.ts` | The per-tick `Input` type | The sim only ever sees this, never devices |
| `src/view/` | Camera, lights, materials, keyboard/controller → `Input` (`padControls.ts` maps the pad), HUD | Standard Babylon (`ArcRotateCamera`, `StandardMaterial`…), plus `@g/materials` for procedural materials (docs/framework/materials.md) and `@g/shell` for keys, pause, overlays, saved bests, URL switches and the page CSS (docs/framework/shell.md); no game rules |
| `src/view/main.ts` | Browser wiring only | Excluded from coverage, so keep logic out of it |
| `test/` | Vitest, headless | Sim tests via `@g/testing`; coverage ≥90% |
| `SPEC.md` | What the game is: the spec it was built from | Keep it current; scope cuts go here |
| `game.json` | The portal card: slug, title, status, release date… | See docs/framework/portal.md. Set `status: "live"` and `released` when it ships. |
| `thumbnail.png` | Optional card image | ≤100 KB; otherwise a title card is generated |
| `assets.manifest.json` | Assets in R2 | The hen, rooster, goose and four vehicles. All the user's CGTrader Royalty Free models. After changing one, `pnpm assets:sync hen-about-town` ([docs/framework/assets.md](../../docs/framework/assets.md)) |

## How a tick works

`createGameLoop` (`@g/render`) turns real time into fixed ticks. Each tick, `world.step(tick, input)` applies input, calls `physics.step()` once, then applies the rules. Randomness comes only from `createRng(seed)`.

## Testing

- Play the sim with scripted players: `test/player.ts` walks the day's route, waiting at the crosswalk for the walk sign; `test/world.test.ts` finishes the day, gets bumped and fetches the dropped letter, and checks determinism.
- Keep scripted players stateful-per-run (a factory), and guard that something moved.
- `test/view.test.ts` is the smoke test: it dresses the world and runs frames through the real game loop on `NullEngine`, with and without (fake) GLB models.

## Commands

`pnpm test`, `pnpm lint`, `pnpm typecheck`, `pnpm build` (from this folder), or `pnpm check` from the repo root.

## Keep files small

Each file has one job and stays well under 200 lines (pri-9t8ezmh). Split a file before it grows past that.

Sound lives in `src/audio/` (iss-9jynndh: the spatial voices move into `@g/audio` when a second game needs them). `engineState.ts` and `voices.ts` are pure; `engineSounds.ts` drives `Voice`s from the traffic; `clucks.ts` (pure) schedules her clucking and switches to the angry loop while she tumbles; `babylonAudio.ts` is the browser-only Babylon backend for the voices; the engine itself and the theme come from `@g/audio` (docs/framework/audio.md) (coverage-excluded, like `loadModels.ts`). With `?debug`, `window.audio.engine` is Babylon's audio engine.

`src/input/dualsense.ts` reads a PS5 DualSense (or any standard-mapped pad) through the Gamepad API: every button by name with presses and releases, the sticks through a round dead zone, the triggers' values, touchpad touches where the browser reports them, and rumble. It's game-agnostic and meant for `@g/shell` once a second game wants a controller (dec-xvg3wwz).
