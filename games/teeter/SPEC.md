# Teeter

- **Slug:** `teeter`
- **Spec written:** 2026-12-12
- **Target ship date:** 2026-12-19
- **Platforms:** desktop, mobile
- **Multiplayer:** none

## Pitch

Drop odd-shaped blocks onto a round platform balanced on a single pivot, and build the tallest tower you can. Every block shifts the weight, the platform tips, and one careless drop sends the whole stack sliding off.

## Core loop

1. The next block hangs from a dropper above the platform; the one after it is shown as a preview.
2. Move the dropper over the platform and turn the block to fit the stack.
3. Drop it. The platform tips toward the added weight, then eases back as the stack settles.
4. Once the block settles, the tower's height is measured and the dropper rises above the new top.
5. If any block falls off the platform, the run ends.

## Controls

The camera looks at the tower and rises with it. It can be turned around the tower: Z / C or the ⟲ ⟳ buttons turn it 45°, and right-dragging orbits freely. Dropper movement follows the camera: up always moves away from you.

| Action | Keyboard | Touch | XR |
|---|---|---|---|
| Move the dropper | Arrows or WASD | Drag anywhere | – |
| Turn the block 90° | Q / E | Turn button | – |
| Turn the view | Z / C, or right-drag | ⟲ ⟳ buttons | – |
| Drop | Space | Drop button | – |
| Restart | R | Retry button | – |
| Pause (Resume, Restart, Exit) | Esc or P | Pause button | – |

**Input:** `{ x: -1..1, z: -1..1, turn: -1 | 0 | 1, drop: boolean }`, in world axes. Touch drags are turned into the same `x`/`z` by the view. `turn` and `drop` act on the press, not while held.

## Win and lose

- **Win:** none; it's a high-score game. The score is the tower's height.
- **Lose:** any block's centre falls below y = -3, well under the platform's rim even at full tilt (about -1.5). Input stops, the blocks keep tumbling, and an overlay shows the run's best height, the blocks placed, the best ever, and Retry and Exit.
- **Pause:** Pause button, Esc or P stops the sim. The game also pauses itself when the tab or app is hidden.
- **Restart:** R or Retry starts a new run with a new seed.

## Entities

| Entity | Physics body | Behaviour |
|---|---|---|
| Pivot | static, small sphere | Fixed at the origin under the platform's centre |
| Platform | dynamic, cylinder (radius 4, height 0.4), mass 20 | Joined at its centre to the pivot by a six-axis joint: it can't slide or spin, and can tip any way up to 25° (the joint's limit). Each tick the sim applies a spring torque back toward level, with damping. The spring stiffens with the stack's weight times its height, so a tall centred tower stands while weight off centre still tips it |
| Block | dynamic, box-based shapes, mass by volume | Shapes: cube (1 × 1 × 1), plank (3 × 0.4 × 0.6), slab (2 × 0.4 × 2), L (two boxes, one body), wedge (a convex hull). While hanging it isn't simulated; dropped, it falls from above the tower's top: 1.5 on a desktop, 0.6 on a phone, or `?drop=` (0.3–3) to try others |
| Dropper | none (mesh) | Holds the next block above the tower's top, clamped to the platform's radius |

A block counts as **settled** when its speed and spin stay below a threshold for 30 ticks (half a second). The next block can only be dropped once the last one has settled, or after a 3 s limit.

## Scoring

Height: the highest point of any settled block above the platform, in centimetres of game units (1 unit = 100 cm), shown live. The best height is kept in the browser (localStorage). No leaderboard.

## Levels and randomness

One endless run. The block sequence comes from `createRng(seed)`, with a fresh seed each run; `?seed=` plays that seed on every run, for practice. Shapes are dealt from shuffled bags of seven (two cubes, two slabs, one plank, one L, one wedge), so a plank, L or wedge never comes more than twice in a row.

The pedestal under the pivot and the white drop guide under the hanging block are looks only.

## Scope

### Must have (ships this week)

Built and tested headless on 2026-12-12; not yet play tested.

- [x] Platform on a pivot with spring-back and a tip cap
- [x] Five block shapes from a seeded bag, with a next-block preview
- [x] Dropper: move, turn, drop; it rises with the tower
- [x] Settling, live height, game over when a block falls off
- [x] Best height in localStorage; restart; pause; game-over overlay
- [x] Touch controls: drag, Turn, Drop, Retry, Pause

### Cut if late

- [ ] Wind gusts after a height threshold
- [ ] A short "wobble" camera shake when the platform tips hard
- [ ] Sounds for landing and falling

### Later (backlog, not this week)

- Daily seed shared by everyone, with a leaderboard
- Tilt the phone to nudge the platform
- Odd materials: ice blocks that slide, sticky blocks

## Assets

| Asset | Kind | Source |
|---|---|---|
| Platform, pivot, blocks, dropper | mesh | primitive |

## Test plan

- [x] A scripted player that stacks 10 blocks without losing (seeds 3–5; seed 1's bag topples a straight tower at 7)
- [x] A scripted player that loses by dropping at the rim
- [x] `assertDeterministic` over a full scripted run
- [x] Pure rules tested on plain numbers: the shape bag, settling, tower height, the dropper clamp and its height above the top, game over
- [x] View smoke test: dress the world and run frames through `createGameLoop` on NullEngine
- [x] Game-specific:
  - [x] An off-centre block tips the platform toward it, and it returns toward level once the weight is centred
  - [x] The tip never exceeds 25°
  - [x] A block dropped onto the centre of an empty platform settles within 2 s

## Open questions

- None yet. The plugin supports ball-and-socket constraints (`addConstraint` in `@rapierphysicsplugin/client` 1.0.23); if they turn out not to suit, the fallback is a kinematic platform tipped by a pure rule from the stack's centre of mass.
