# <Title>

<!--
Copy of specs/_TEMPLATE.md, made by `pnpm new-game <slug>`. Fill every section; delete these comments.
A spec must fit in ONE week (pri-vzpyrd2). If it doesn't, move features to "Cut if late" or "Later".
Original designs only (pri-dyp04t4): genres and mechanics are fine; names, characters, art, music and levels of existing games are not.
See templates/game/SPEC.md for a filled-in example.
-->

- **Slug:** `<slug>`
- **Spec written:** YYYY-MM-DD
- **Target ship date:** YYYY-MM-DD (≤ 7 days after the spec)
- **Platforms:** desktop / mobile / XR
- **Multiplayer:** none | relay | authoritative <!-- dec-zdzh8mf; "none" unless the game is about playing together -->

## Pitch

<!-- Two sentences: what the player does and why it's fun. -->

## Core loop

<!-- What happens every few seconds, as a short numbered list. -->

## Controls

| Action | Keyboard | Touch | XR |
|---|---|---|---|
| | | | |

<!-- The view maps devices to the sim's Input type. List the Input fields here, e.g. `{ x: -1..1, jump: boolean }`. -->

**Input:** `{ }`

## Win and lose

- **Win:**
- **Lose:**
- **Restart:**

## Entities

| Entity | Physics body | Behaviour |
|---|---|---|
| | dynamic / static / kinematic / none, shape | |

## Scoring

<!-- What scores, and whether it goes to a leaderboard. "None" is fine. -->

## Levels and randomness

<!-- What the seed decides (layout, spawns…). Everything random comes from createRng(seed). -->

## Scope

### Must have (ships this week)

- [ ]

### Cut if late

- [ ]

### Later (backlog, not this week)

-

## Assets

| Asset | Kind | Source |
|---|---|---|
| | mesh / texture / sound | primitive / generated / R2 |

<!-- Primitives and materials need no assets. Anything else is listed in assets.manifest.json. -->

## Test plan

Every game needs at least these, in `test/` (see docs/framework/testing.md):

- [ ] A scripted player that **wins** (several seeds)
- [ ] A scripted player that **loses**
- [ ] `assertDeterministic` over a full scripted run
- [ ] Pure rules tested on plain numbers
- [ ] View smoke test: dress the world and run frames through `createGameLoop` on NullEngine
- [ ] Game-specific:

## Open questions

<!-- Anything unclear goes to Vrek with vrek_ask, not guessed. List the question ids here. -->
