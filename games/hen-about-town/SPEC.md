# Hen About Town

- **Slug:** `hen-about-town`
- **Spec written:** 2026-12-14
- **Released:** 2026-12-22, as slice 1 (iss-r49y1st, dec-98gmdcs). Later slices grow the live game; unfinished ones ship dark behind a switch.
- **Platforms:** desktop first (keyboard); touch behind `?touch` (an on-screen stick and Flap button) until the user makes it the default on touch screens
- **Multiplayer:** none

## Pitch

Mabel the hen runs the day's errands around the little town of Puddleford, which means crossing its roads. She walks, flaps a little, and gets bumped (never hurt) when she misjudges the traffic. Cosy and funny.

## Core loop

1. Read the errand: what Mabel carries (in her beak), and who it's for.
2. Find a way across: wait for the crosswalk's walk sign, time a gap, or flap over a fence or a car.
3. Hand it over. The neighbour says a line, and may hand over something else to take on.
4. Gather the lost chicks on the way, and lead them home to the coop in a line, through the gate into her yard.

## Controls

| Action | Keyboard | Controller (PS5 DualSense, or any standard pad) | Touch | XR |
|---|---|---|---|---|
| Turn left/right | ←/→ or A/D | left stick or D-pad ←/→ (the stick by how far it's pushed) | on-screen stick ←/→ (`?touch`) | – |
| Walk forward/back | ↑/↓ or W/S | left stick or D-pad ↑/↓ | on-screen stick ↑/↓ | – |
| Flap (hold to glide) | Space | × | hold Flap | – |
| Look around | drag | right stick (the turn stays); R3 back behind her | drag the town; pinch to zoom | – |
| Pause | Esc or P | Options | ❚❚ | – |
| Start, another day | Enter or click | × or Options | tap the card's button | – |

A bump rumbles the controller. The keys, the pad and the on-screen controls work together. The on-screen stick is the pad's left stick, so the camera stays behind her; a small dead zone on each axis keeps a straight walk from drifting into a turn (`controls.touch` in src/settings.ts). In Chrome a controller button doesn't count as a user gesture, so sound starts only after the first click or key press.

**Dev only:** in `pnpm dev`, M opens the town map: a plan of the town with every placement's x, z and where everything is now, for planning levels. The day waits while it's open.

**Input:** `{ x, z, flap }` in world axes. The view's steering turns the keys and the pad into this, like For Punch's.

## Win and lose

- **The day is done** when the three deliveries are made and the three lost chicks are home. A card then says so, with how many bumps it took.
- **No losing.** A vehicle that hits Mabel from the side bumps her (landing or standing on one never does): she's knocked back in a puff of feathers and dazed for a moment. What she carries drops where she was hit (as it does when she flaps), and her chicks scatter to the nearest sidewalk. A vehicle that hits a chick knocks it rolling, much further than her (it's tiny and light), and once it's still it runs for the sidewalk. Nothing else is lost.
- **Restart:** "Another day" builds the town again from the next seed (the traffic changes; the map doesn't).

## The town (slice 1)

One neighbourhood, laid out on x (east) and z (north), in metres:

| Place | Where | What's there |
|---|---|---|
| The farm edge | south of Mill Road | Mabel's coop (home) in its fenced yard (a picket fence all round, a hinged gate in front of the coop door), grass, a low farm fence with a gate gap by the crosswalk |
| Mill Road | z −3.5..3.5 | Two lanes (eastbound in the south lane), sidewalks with a curb, a crosswalk at x 0 with a signal |
| Main street | between the two roads | The general store (Barnaby the rooster's), hotel, bank, saloon and sheriff's office; hedges and low walls |
| Elm Lane | z 30..36 | The quiet side street: two narrower lanes, slow and rare cars, no signal |
| North of Elm Lane | beyond | Gertrude the goose's pond and cottage, the blacksmith's and the church |

Invisible walls keep Mabel within the neighbourhood; the roads run on past them into fog.

## Entities

| Entity | Physics body | Behaviour |
|---|---|---|
| Mabel | dynamic sphere (r 0.25) | Walks by input; flaps (stamina); glides while flap is held; knocked back by a bump |
| Ground, sidewalks, fences, walls, the coop | static boxes | What she stands on and walks into; `groundAt` reads the same boxes |
| The level's buildings (a western main street: store, hotel, bank, saloon, sheriff, church…) | static convex hulls, their models over them | She walks into their walls and lands on their real roofs; the feather slides off them |
| The level's trees (oaks, ashes, aspens, pines, in sizes) | a static cylinder per trunk; no body in the crown | She bumps into trunks and flies through the leaves |
| Vehicles | animated (kinematic) bodies the traffic moves: each file's simplified collision shell (about 300 triangles), or its kind's box without one | Cars, trucks and tractors drive their lane, keep their distance, stop for the red light, and brake (and honk) for a hen or chick in the lane when the driver notices. Solid: she stands on them and is stopped by their sides |
| Chicks | dynamic pucks (sphere, 0.07 m, 0.1 kg) that walk by pushes and hop up curbs; freed to roll after a hit, on the town's boxes only (`chickBodies.ts`) | Lost until Mabel comes near on her feet, then follow her trail in a line. Left anywhere (where they were lost, where the line stopped, the sidewalk they ran to, home), they potter about within a few steps of it, and now and then go exploring, a few metres to a dozen any way at all, settling wherever they get to or are stopped: so in time they get anywhere, sometimes across a road, and home ones out of a gate left open. The line stops when she flaps (they can't follow her up): followers wait where they are, or run off the road first, till she comes back for them. Scatter when she's bumped; roll when hit themselves. Home while they're in her yard: one that gets out is lost again. Fences and the gate stop them, and she can shove them |
| Her yard's gate | a dynamic panel on a hinge (a 6DoF joint), stiff with friction (`gate.ts`) | Swings only inward: she pushes it open going in, and from inside can only push it shut, so she flaps over the fence to leave. It stays where it's pushed, and a chick can't shift it |
| Barnaby, Gertrude | none | Stand in their yards; take a delivery and give the next |

## Flight

- **Stamina:** 3 flaps. Each sets her rise to 3.3 m/s (about 0.55 m each). On the ground, flaps refill one per 0.5 s.
- **Glide:** holding flap while falling caps the fall at 2 m/s.
- **A flap drops what she carries** (dec-faej8t5), at her feet where she took off. She picks things up (from the ground or a neighbour) only standing on the ground, so flapping on the spot costs nothing, but flying across a road leaves the errand behind: carry it over on foot.
- **Reach:** about one lane at most; never across a road. Three flaps lift her about 1.65 m: onto a car's bonnet (about 1.1 m) or the pickup's bed, or a tractor's bonnet (1.5 m); a car's roof (1.8 m) only from its bonnet, a truck's box (3.4 m) only from something else.
- **Physics movement (dec-e6m02rm; the only movement, dec-85gh5a4):** she's a puck that can't roll, moved only by impulses: walking pushes against what's under her, up to her grip, so a vehicle carries her by that push and a landing on a moving one skids before she grips. Standing comes from what she touches. A bump tumbles her (dec-8dwxyne): her body becomes a rolling ball and her skeleton a ragdoll (wings, neck, head, legs and tail flopping on joints) until she's lain still, then she stands back up.
- **Riding:** a vehicle she stands on carries her: her walking is relative to what she last stood on, so she can walk about on a moving roof, and jump from one vehicle to another (keeping its speed in the air). Nearing the edge of town on one, she hops off onto the nearest sidewalk, steering held till she lands. The vehicle she rides (or just hopped off) never bumps her.
- Upgrades come in later slices.

## Traffic

| Lane | Vehicles | Speed | Gap |
|---|---|---|---|
| Mill Road, each way | cars; 15% trucks, 8% tractors | 11 m/s (trucks 8.5, tractors 4.4) | about 2.5–7 s |
| Elm Lane, each way | cars; 15% tractors | 7 m/s (tractors 2.8) | about 7–16 s |

A tractor is slow, and nobody overtakes: it holds up whatever's behind it.

- **The signal:** cars get green 14 s, then yellow 3 s, then red 9 s, when Mill Road's crosswalk shows walk. A car that can still stop at its stop line on yellow or red does.
- **Drivers react:** most drivers (75%, decided per vehicle by the seed) notice a hen or chick in their lane ahead. They brake, and honk.

## Errands

A level lists its items (`items` in `src/levels/`). Each starts in Mabel's beak, with a neighbour (or at the coop), at a spot, or with one of a list (spots, neighbours and the coop, mixed) picked by the day's seed. Each goes to a neighbour, the coop, or a spot, where she puts it down and it stays. Every item is out from the start, unless it waits `after` another's delivery. She carries one at a time, in any order: walking up to a neighbour who has one gets it handed over, and walking onto one on the ground picks it up. The HUD says where what she carries goes; empty-handed, it shows the nearest item waiting for her, and beacons stand over every one. Day 1 tells its story in order:

| # | Mabel carries | From | To | Crossing |
|---|---|---|---|---|
| 1 | a letter | the coop (she starts with it) | Barnaby | Mill Road |
| 2 | a bag of seed | Barnaby | Gertrude | Elm Lane |
| 3 | Barnaby's megaphone | Gertrude | Barnaby | Elm Lane |
| 4 | a tin can | Corvin the raven | Billy the goat, on the farm | Mill Road |
| 5 | her coffee mug | one of three spots on the farm (by the day's seed) | the coop | none |

Around town on day 1 too: Corvin the raven past Barnaby's store, Billy the goat roaming the farm (he wanders, so she has to find him; he stands still when she comes near; his beacon only shows once she's within 15 m), and Rusty the fox lurking by the pond.

Three lost chicks wait around town: one in a front yard, one by Elm Lane, one near the pond. Day 1 is `src/levels/level-1.ts`; further days are levels of their own (the same town, their own story, neighbours, chicks, errands and tuning), reached by "Next day" on the end card.


## Feathers

A level can lay feathers on the grass (`feathers`). With one in her beak, Mabel's flaps take her twice as high, so she can clear traffic or a hedge, but her beak's full: she can't take anything else. It's spent when she lands from a flight with it: it slips out and floats down, a real physics body in the town's air and its light breeze, tumbling and drifting downwind. It slides down roofs; if it comes to rest on the road, a sidewalk, the pond or a vehicle (it rides along on one), a gust blows it up and off, till it's down on grass. After a moment there she can pick it up again. A feather that floats out of town goes back to where it started. Day 1 has one by Mill Road, near Barnaby's.

## Scoring

None. The end card counts bumps, just for fun.

## Levels and randomness

The map is fixed. The seed decides the traffic: gaps, trucks and tractors, paint, and which drivers notice.

## Scope

### Must have (slice 1)

- [ ] The neighbourhood, built from one layout (pure data) for both physics and looks
- [ ] Walk, turn, flap, glide, bump
- [ ] Traffic with the signal and drivers who react
- [ ] The three-delivery chain and the chicks
- [ ] Hen, rooster and goose models from R2, and the user's vehicles, with primitive stand-ins when any is missing

### Cut if late

- [ ] The feather puff and honk bubbles

### Later (backlog)

- The day clock and rush hour; more districts; rivers, rails, the market and the highway; neighbour requests and collectibles; flap upgrades; the coop's chicks and decorations; touch controls on by default on touch screens (with `"mobile"` in game.json); sound.

## Assets

`assets/` (gitignored, in R2 by content hash): `hen.glb` (SK_Chicken), `rooster.glb` (SK_Rooster), `goose.glb` (SK_Goose, trimmed to the clips it needs), exported from the user's files in `media/chicken/`. `car-1.glb`, `car-2.glb`, `truck.glb`, `tractor.glb` are made by `scripts/vehicles.py` from the user's low-poly car pack (its exports, and the two cars exported from its .blend with their parts still separate) and its palette image (also in `media/chicken/`): the palette put back, the bodywork on a `paint` material the game colours per vehicle (a truck's box on `cargo`), each one mesh facing +z, its wheels separate so they roll. `hen.glb` is made by `scripts/hen.py`, which adds the clips her file lacks (Flap, Glide, and IdleCarry: standing with something in her beak, she looks about instead of pecking) and a `Beak` node on her head bone, where what she carries hangs. `engine-idle.mp3`, `engine-driving.mp3`, `engine-accelerate.mp3`, `engine-decelerate.mp3` are the user's own engine sounds, and `theme.mp3` the user's own theme song (media/audio/). `cluck-normal.mp3` and `cluck-angry.mp3` are the user's cuts of Breviceps' "Chicken clucking" (Freesound 456803, CC0). The town and the chicks are primitives for now.

**Sound.** Traffic is heard from Mabel, panned as the camera faces: the nearest six vehicles within 45 m each get a voice. A stopped vehicle idles; a moving one plays the driving loop, its note rising with speed; pulling away plays the accelerate clip, stopping the decelerate one, with the loops cross-faded under them. Trucks are pitched lower and louder than cars, tractors lower still, and every vehicle a little differently. The theme loops quietly behind it all, not spatial. Mabel clucks now and then: a random phrase of her calm clucking every 2–5 s. While she's rolling (a bump's tumble) she squawks in an angry loop instead, which fades over a second once she's up; then her calm clucking resumes. Sound starts with "Off we go" and pauses with the game.

## Test plan

- [ ] A scripted player who **finishes the day**: crosses on the walk sign and in gaps, makes every delivery and brings every chick home
- [ ] Dropped onto a vehicle, she lands without a bump, and it carries her (its box, and a triangle shell)
- [ ] A scripted player who walks into traffic and **gets bumped**: the item drops, chicks scatter, and she can pick it up again
- [ ] `assertDeterministic` over a scripted run
- [ ] Pure rules: flight, signal, traffic (following, stopping, noticing), chicks, errands, the bump test, `groundAt`
- [ ] View smoke test through `createGameLoop` on NullEngine

## Open questions

- None open. (Settled: the hen, rooster, goose and car pack are the user's CGTrader Royalty Free models, in R2.)

## Hints

The first time each day a neighbour is where something goes (as the day starts, or as she picks something up), the camera glides over to them, wherever they are, holds a moment so you can see them and their beacon, and glides back. The day waits meanwhile.
