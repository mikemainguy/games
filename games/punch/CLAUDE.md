# Game: For Punch

A memorial to Punch, the young macaque at Ichikawa City Zoo who carried a plush orangutan everywhere and died on December 11, 2026. Built from SPEC.md, scaffolded from templates/game. Read `docs/framework/` for the packages it uses.

A reflection on resilience, not a casual game (dec-w4t8p29): one continuous day, gentle third-person narration, no timer, score or failure (dec-2wc4h9x). The plush is described, never branded (SPEC.md, "Why this game").

## Where things are

- `src/sim/world.ts`: the tick (input → physics → rules), the phases (ready → playing → won → released) and the story's events (approached, befriended, remembered). `social.ts` holds the approach and groom rules, `troop.ts` the monkeys' legs (seek, climb), `layout.ts` the seeded enclosure and memory spots as plain numbers.
- `src/view/story.ts`: the narration as data, one moment per beat, each with an optional `media` slot for images or video later. Add or change words there, not in the sim.
- Monkeys are spheres in the sim; the view hides them and draws a procedural macaque over each (`src/view/monkeyModel.ts`). Monkeys don't collide with each other (collision groups in `monkey.ts`).
- **GLB monkeys** (behind `?monkeys=glb`, iss-6pxe6hg): `src/view/glbMonkey.ts` makes each monkey from a rigged, animated GLB instead, and `clips.ts` picks its clip (idle, walk, run, groom, sit, turnLeft, turnRight) and cross-fades. The file has no turn clips, so turning on the spot steps with a slowed walk, and `turnBend.ts` bends the spine, neck and head into the turn (the tail out) after the clips each frame, about the world's vertical in each bone's parent frame (dec-2x7dbvj). Punch's plush hangs from his model's right hand as the clips move it: the view reports the hand (`MonkeyModel.hand`, nudged out beside him by `GRIP_BESIDE`) to the sim with `world.grip`, and the sim's hand body follows it while she dangles (dec-9ymz8h7). Today's file is a **stand-in**: the user's CGTrader royalty-free monkey, licensed for use but not redistribution, so **it is never committed** (`public/models/` is gitignored). The models stand on their file origin (where the clips put the feet), sized `BODY_HEIGHT` (troop) or `BABY_HEIGHT` (Punch) sphere radii tall. To try it, copy it to `public/models/stand-in-monkey.glb` (the user keeps the original as `media/SK_Monkey_Stylized.glb`; `media/stand-in-macaque.glb` is it reshaped in Blender toward a Japanese macaque, from `media/SK_Monkey_macaque.blend`). Punch uses `public/models/punch-baby.glb` when it's there: the same rig and clips with a baby's big head and pink face (`media/punch-baby.glb`, from `media/SK_Monkey_punch_baby.blend`); without it he's a copy of the troop's model. His texture is his own (`media/T_Punch_baby.png`: grey-brown, a browner cap, a cream throat, matched to AP's March 2026 photo of him), and he wears shell fur (`src/view/furShells.ts`: copies of his skinned mesh pushed out along their normals before skinning, cut into strands, leaving the pink face bare); `?fur=off` turns it off to compare. Without the file, the game draws the primitive macaques. Open any model in the model viewer (`apps/models`) to see its clips.
- The sim's wall is a tall invisible barrier; `src/view/decor.ts` draws the low fence, the meadow and the trees.
- The ending (`src/view/ending.ts`) runs on real time: dusk once the troop is whole, then Punch's lantern when the player presses Space, then the rest. The sim keeps stepping so the troop gathers round Punch.
- Shy monkeys show trust by body language (`view.ts`: a sideways glance that turns to face him, a heart at half trust), not bars.
- `src/view/touch.ts`: the phone controls (stick, Jump, Groom), shown on `(pointer: coarse)` screens; test drafts on a phone through the unlisted preview (dec-amwb649).
- **Punch's story, then free play** (dec-xy9rrg6): a first visit plays the story; `src/view/visit.ts` remembers on the device once it reaches the memorial card, and later visits start in free play (`StoryMode` "free": no titles or chapter lines, all spots open). `?story=1`/`?story=0` chooses. The words are `CHAPTER_LINES` in `src/view/story.ts` and `CHAPTER_TITLES` in `chapterTitle.ts`. The story plays itself (dec-1anfbdb): `src/sim/director.ts` acts Punch's life out, each beat waiting for `story.quiet`; the player only clicks (or Space/Enter) the lines on (`story.advance`), and has no walking, camera drag or Remember prompt until free play. During Chapter I, the opening, the camera looks down over the enclosure (`overlook` in `cameraRig.ts`). Its `pilot` drives him like the turn keys: he turns towards where he's going (on the spot for a big turn) and only walks forward; `view.steer(heading, false)` faces him that way without swinging the camera. The test bots reuse the director's `walker` and `befriender` (straight lines, full speed).
- **The five chapters** (dec-67axm3h): `src/sim/chapters.ts` says which chapter the day is in from its milestones, forward only; `journey.ts` tracks it and emits `chapter`. `src/view/chapterTitle.ts` fades each chapter's title in over play without stopping it.
- **The plush is Punch's anchor** (iss-53bmysb): `src/sim/anchor.ts` says how he holds it (by the hand, one-arm while grooming, lap from dusk) and whether it's set down; draw the plush only through `src/view/plush.ts` (see Oran-Mama below).
- **The chapters are a ladder** (the user, 2026-12-12): each needs the one before it, and each memory spot belongs to a chapter (`MEMORY_CHAPTER` in `chapters.ts`), opening only once that chapter begins (in the story; free play opens them all).
- **The album**: `src/view/album.ts` is the list of photos and videos per chapter, **the file the user edits**; the files go in `public/album/`. `reminisce.ts` offers a chapter's or a memory spot's pictures with the "Remember" prompt; `gallery.ts` is the slideshow's state and markup (`embeds.ts` turns YouTube links and PBS embed links into players); the memorial card's "Look back" opens the whole album. The day holds still while it's open (`viewing` in `screens.ts`).
- **The "Remember Punch" page** (`remember/index.html`, its own page at `/games/punch/remember/`, iss-bv07bxj): labelled example prompts, the player's own words and share buttons that open each site for them to post. The words to edit (`PROMPTS`, `HASHTAG`) are in `src/remember/share.ts`. It's a second Vite entry (`vite.config.ts`); the memorial card links to it.
- `test/bots.ts` has the scripted players: `befriendAll`, `visitMemories`, `wholeJourney`, and `chaos` (random input, for the no-going-back tests in `test/chapters.test.ts`).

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

- Play the sim with scripted players: see `test/world.test.ts`. This game has no losing (dec-2wc4h9x): its tests are the whole journey, a long wander that changes nothing, and `assertDeterministic`.
- Keep scripted players stateful-per-run (a factory), and guard that something moved.
- `test/view.test.ts` is the smoke test: it dresses the world and runs frames through the real game loop on `NullEngine`.

## Commands

`pnpm test`, `pnpm lint`, `pnpm typecheck`, `pnpm build` (from this folder), or `pnpm check` from the repo root.

## Keep files small

Each file has one job and stays well under 200 lines (pri-9t8ezmh). Split a file before it grows past that.
- **Turn-and-walk keys** (behind `?controls=turn`): `src/view/steering.ts`. Left and Right turn Punch, Up and Down walk him forward and back the way he faces, and the camera swings behind him (`view.steer`). It's view-side: the sim still gets world-axis input. Touch is unchanged.
- **Monkey Mountain** (behind `?enclosure=2`, dec-8jj0qe6, iss-yakv601): `src/sim/monkeyMountain.ts` lays out the real enclosure from `Slab`s (`src/sim/slab.ts`: convex footprints with flat or sloping tops, built as convex hulls; `groundAt` reads them exactly). The seed turns the whole place. Step 1 (the sim) is done; the rock look, ground and wall, and props come next, drawn over these pieces.
- **Monkey Mountain in Blender** (iss-jzygpb2): the look is sculpted in Blender over a blockout of the sim's pieces. `npx esbuild tools/blockout.ts --bundle --platform=node --log-level=warning | node > media/monkey_mountain_blockout.json` exports the layout; `media/monkey_mountain.blend` (untracked) is built from it. Blender (x, y, z) = game (−x, −z, y), so the exported GLB loads in place. Don't move pieces in Blender: change `monkeyMountain.ts` and re-export.
- **Monkey Mountain's model** (`?enclosure=2`): `src/view/mountainModel.ts` draws `public/models/monkey-mountain.glb` (exported from `media/monkey_mountain.blend`'s Export collection with lights, WebP textures; not in git until R2, dec-d1w07s3) over the sim's pieces, turned by `layout.turn`, and drives its `lamp-*` lights with dusk. `test/mountainModel.test.ts` checks the real GLB's heights against `groundAt` when the file is present. Loaders live in `src/view/loadModels.ts`.
- **Monkey Mountain's pit** (iss-w1d221c): the GLB also holds the dirt floor, the 24 `pit-wall-NN` segments (concrete + railing), the walkway and lawn at 3 m. `mountainModel.nudge` keeps the camera looking over the wall (`clearView`: tip up, then swing round over the pit) as a passing nudge, and `update` lifts away the railing nearest an outside camera. The v1 decor's trees rise to the lawn; its meadow and fence hide.
- **The camera keeps the player's angles** (`src/view/cameraRig.ts`): a drag sets the player's yaw and pitch, and they stick through a new day (with zoom, and the turn relative to the day's first look). Anything the game does for a moment is a `Nudge` on top (Monkey Mountain's `clearView` to see over the wall) or a follow offset (turn keys); the camera eases back when it's over. The ending's orbit calls `rig.release()` so it isn't taken for a drag.
- **Oran-Mama, the plush** (dec-92xxdvn): a ragdoll in the sim (`src/sim/ragdoll.ts`, six parts on ball joints, terrain-only collisions) hanging by its paw from a kinematic hand at Punch's right side (`src/sim/oranMama.ts`, which also holds the set-down / left-behind / pick-up rules from Chapter IV, and fetches it to his lap at dusk). `src/view/plush.ts` draws it over the parts, from `public/models/plush.glb` when present (local only: modelled in `media/oran_mama.blend`, parts named `plush-torso`… centred on their bodies, facing Blender -Y) or soft shapes; it glows while waiting, and `hud.ts` says where she is. A teleport (`fetch`) needs the TELEPORT prestep for one physics step and `computeWorldMatrix`; a joint added to a sleeping body needs a wake-up.
