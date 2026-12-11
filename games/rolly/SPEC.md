# Rolly

- **Slug:** `rolly`
- **Spec written:** 2026-12-11
- **Target ship date:** 2026-12-18 (shipped 2026-12-11)
- **Platforms:** desktop, mobile (tilt, added 2026-12-11: iss-agpghyn)
- **Multiplayer:** none

## Pitch

Roll a ball around floating islands of stepped block terraces, jumping up tiers and over gaps to grab every coin. Three handmade levels, each a race against your own best time.

## Core loop

1. Spot the nearest coin from the isometric view.
2. Roll to it, jumping up a tier or across a gap on the way.
3. Overshoot an edge and you drop back to the last block you stood on, losing 3 seconds.
4. Take the last coin to stop the clock; beat your best time, or go on to the next level.

## Controls

The camera is a fixed isometric view, so the view turns screen directions into world directions: up pushes away from the camera, right pushes to screen-right.

On a phone (iss-agpghyn), tilting shifts gravity: the ball rolls downhill, up to a 30° tilt. The angle you hold the phone at when you tap to start counts as level, and the Level button resets it. Either way up works; rotating the screen recalibrates. Lifting the phone sharply jumps, and tapping the screen is the backup.

| Action | Keyboard | Touch | XR |
|---|---|---|---|
| Roll | Arrows or WASD | Tilt the phone | – |
| Jump | Space | Lift the phone, or tap | – |
| Restart the level | R | Retry button | – |
| Next level (after a win) | Enter | Next button | – |
| Pick an unlocked level | 1–3 | – | – |
| Level the tilt | – | Level button | – |
| Pause (Resume, Restart level, Exit) | Esc or P | Pause button | – |

**Input:** `{ x: -1..1, z: -1..1, jump: boolean, tilt?: { x, z } }`, in world axes. `tilt` is the sine of the tilt angle (≤ 0.5) and pulls the ball at g × tilt.

## Win and lose

- **Win:** every coin collected. The run time (ticks played plus penalties) is final, and saved if it beats the browser's best.
- **Lose:** none. Falling below y = -4 respawns the ball on the last block it stood on and adds a 3 s penalty.
- **Level complete:** the game stops and an overlay shows the time, falls, best time, and Next level, Retry and Exit (iss-c3v3dft). Exit goes back to the portal.
- **Pause:** the Pause button, Esc or P stops the ball and the clock. The game also pauses itself when the tab or app is hidden. On a phone, Resume recalibrates the tilt.
- **Restart:** R restarts the level. Finishing a level unlocks the next; Enter goes on, and 1–3 replay any unlocked level.

The clock starts at the player's first input, not when the page loads.

## Entities

| Entity | Physics body | Behaviour |
|---|---|---|
| Terrain | one static heightfield for the whole level (dec-qna9g6a) | Each grid cell is a 2 × 2 block whose top is at y = tier (0–3); a tier is 1 unit, so one jump climbs one tier, not two. Rounded for looks and physics: seen from above, tier outlines have rounded corners (radius 0.9, 45% of a block; outer corners cut, inner corners filled; try others from 0.3 to 0.95 with `?corner=0.6`); horizontal edges are rounded with radius 0.3 (lips over drops, fillets at wall bases). Holes are pits |
| Ball | dynamic sphere, diameter 0.8, mass 1 | Pushed by an impulse each tick (less in the air); jumps with an upward impulse when grounded |
| Coin | none (cylinder mesh) | Placed by the level's layout. Collected when the ball's centre is within 1 unit; checked by rules.ts |

## Scoring

Run time in ticks (60 per second) plus 180 ticks per fall. The best time per level and the furthest level unlocked are kept in the browser (localStorage); no leaderboard (que-x7kzdgr).

## Levels and randomness

Three handmade levels in src/sim/levels.ts, coins included, each harder than the last (dec-egqw12v, replacing the seeded coins of que-jjm304e after play testing):

1. **Steps:** 6 × 6, tiers 0–1, 7 coins. Learn to roll and climb.
2. **Gaps:** 7 × 7, tiers 0–2, 8 coins. Holes split the island, so you must leap them.
3. **Summit:** 8 × 8, tiers 0–3, 14 coins.

Nothing is random, so best times are comparable. The ball can roll to a block at most one tier up, or leap a one-block hole to a block no higher; a test checks every coin can be reached with those moves.

## Scope

### Must have (ships this week)

Built, tested headless and play tested in a browser on 2026-12-11.

- [x] Terraced level, isometric camera following the ball
- [x] Roll, jump (one tier), coins, respawn with penalty
- [x] Timer, coins left, best time per level and progress in localStorage
- [x] Three levels with fixed coins; restart, next level, pick an unlocked level

### Cut if late

- [x] Rounded terrain: one heightfield for looks and physics (iss-2b919jp; play test pending)
- [x] Level-complete overlay; pause with Resume, Restart and Exit (iss-c3v3dft)
- [x] Phone controls: tilt to roll, lift or tap to jump (iss-agpghyn; play test on a phone pending)
- [x] Coins spin at different speeds, in both directions
- [ ] Coin pickup effect
- [ ] Sounds

### Later (backlog, not this week)

- More levels, a level select screen; bridges or overhangs once the physics plugin builds triangle meshes with internal-edge fixing (iss-g0hez5s); an online leaderboard once apps/api exists (dec-fyxzczm)

## Assets

None: primitives and standard materials only.

## Test plan

- [x] A scripted player that **wins** every level: plans a path over the grid and steers along it, jumping up tiers and leaping holes
- [x] A scripted player that **loses**: there is no loss, so it falls off instead and is respawned with the penalty
- [x] `assertDeterministic` over a full scripted run
- [x] Pure rules tested on plain numbers: ground height, grounded, coin pickup, timer formatting, screen-to-world input
- [x] View smoke test: dress the world and run frames through `createGameLoop` on NullEngine
- [x] Tilt: every level can be won by tilting alone; tilt maths (calibration in any posture, screen rotation, dead zone, cap), lift detection and the permission flow are tested on plain numbers and fake events
- [x] Game-specific: every coin is reachable on every level; one jump climbs one tier but not two; the clock waits for the first input; best times are only saved when beaten; levels unlock in order

## Open questions

None. Answered: que-w1mvq22 (terraces, free rolling), que-9x6hcjw (respawn with penalty), que-jjm304e (one handmade level, then replaced by dec-egqw12v: three fixed levels), que-x7kzdgr (best time in the browser).
