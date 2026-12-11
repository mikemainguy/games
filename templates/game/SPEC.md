# Roll to the Pad

- **Slug:** `template`
- **Spec written:** 2026-12-11
- **Target ship date:** 2026-12-11
- **Platforms:** desktop
- **Multiplayer:** none

## Pitch

Push a ball across a floating platform and stop it on a small green pad. Overshoot and you roll off the edge.

## Core loop

1. Push the ball toward the pad.
2. Brake before you overshoot.
3. Land on the pad to win, or fall off and try a new layout.

## Controls

| Action | Keyboard | Touch | XR |
|---|---|---|---|
| Push left/right | ←/→ or A/D | – | – |
| Push forward/back | ↑/↓ or W/S | – | – |
| Restart | R | – | – |

**Input:** `{ x: -1..1, z: -1..1 }`

## Win and lose

- **Win:** the ball's centre is within the pad's radius while it's on the ground.
- **Lose:** the ball falls below y = -3.
- **Restart:** R builds a new world from the next seed.

## Entities

| Entity | Physics body | Behaviour |
|---|---|---|
| Platform | static box, 12 × 1 × 12 | Floor |
| Ball | dynamic sphere, mass 1 | Pushed by input with an impulse each tick |
| Pad | none (cylinder mesh) | Win zone, checked by rules.ts |

## Scoring

None.

## Levels and randomness

The seed places the ball on the near edge and the pad on the far edge, both at a random x.

## Scope

### Must have (ships this week)

- [x] Push, win, lose, restart
- [x] Status text

### Cut if late

- [ ] Touch controls

### Later (backlog, not this week)

- Moving pads, time trial

## Assets

None: primitives and standard materials only.

## Test plan

- [x] A scripted player that **wins** (seeds 1–5)
- [x] A scripted player that **loses** (holds left)
- [x] `assertDeterministic` over a full scripted run
- [x] Pure rules tested on plain numbers
- [x] View smoke test through `createGameLoop` on NullEngine
- [x] Game-specific: idle doesn't move the ball; the seed changes the layout

## Open questions

None.
