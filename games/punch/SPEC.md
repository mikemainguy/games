# For Punch

- **Slug:** `punch`
- **Spec written:** 2026-12-12
- **Target ship date:** 2026-12-18
- **Platforms:** desktop
- **Multiplayer:** none

## Why this game

A memorial. Punch was a Japanese macaque at Ichikawa City Zoo in Japan, born in 2025. His mother turned him away, and he carried a plush orangutan everywhere he went. In 2026 the world watched him slowly find his place in the troop. He died on December 11, 2026.

The game tells that story gently. There's no violence and no harsh failure: the worst that happens is that the sun sets and you try again tomorrow. The plush is described, never branded, and Punch is drawn as an original, procedural character (pri-dyp04t4).

## Pitch

You are Punch, a baby macaque who never lets go of his orange plush. Before sunset, earn the trust of the six monkeys in the enclosure by tiptoeing up to them and grooming them. Every friend you make follows you, and when the whole troop is with you, the evening sky fills with lanterns.

## Core loop

1. Spot a monkey on a rock or on top of the mountain.
2. Walk over and jump up to it, then slow down as you get close: rushing in startles it.
3. Hold Groom next to it until its trust fills.
4. It becomes a friend and follows you. Go to the next one before the sun sets.

## Controls

| Action | Keyboard | Touch | XR |
|---|---|---|---|
| Walk (camera-relative) | ←↑↓→ or WASD | – | – |
| Tiptoe (slow, never startles) | hold Shift | – | – |
| Jump | Space | – | – |
| Groom | hold E | – | – |
| Turn the camera | drag with the mouse | – | – |
| Pause | Esc or P | – | – |
| New day (new layout) | R | – | – |

**Input:** `{ x: -1..1, z: -1..1, jump: boolean, groom: boolean }`, in world axes. The view maps screen directions with `screenToWorld` and scales the axes for tiptoe.

## Win and lose

- **Win:** all six monkeys are friends. Punch stops, the troop gathers around him, the sky turns to dusk and lanterns rise. A memorial card follows.
- **Lose:** the day runs out (4 minutes from the first move): "The sun has set". It shows how many friends Punch made.
- **Restart:** R, or the card's button, starts a new day with the next seed.

## Entities

| Entity | Physics body | Behaviour |
|---|---|---|
| Ground | static cylinder, radius 13 | The enclosure floor |
| Wall | 20 static boxes in a ring | Keeps everyone inside |
| Mountain | 3 static cylinders, tops at 1, 2 and 3 | Climbed one jump at a time; one monkey sits on top |
| Rocks | 5 static cylinders, tops 0.6–1.1 | One monkey sits on each |
| Punch | dynamic sphere, radius 0.3 | Walks toward a target velocity; jumps; grooms; doesn't collide with other monkeys |
| Troop monkeys (6) | dynamic spheres, radius 0.4 | Shy: stay home, hop away when startled, walk back. Friend: follow Punch to a place in a ring around him, jumping up ledges |

Monkeys only collide with the terrain (collision groups), so friends never shove Punch off a ledge.

## Rules

- **Startle:** Punch moving faster than 2.2 m/s within 1.6 m of a shy monkey startles it: it loses a third of its trust and hops away. A monkey can be startled again only after 1.5 s.
- **Groom:** hold Groom while standing within 1.2 m of a shy monkey on the same level. Trust fills in 2.5 s. Letting go keeps the trust earned so far.
- **Friend:** at full trust. Friends no longer startle.

## Scoring

The fastest day (time to befriend the whole troop) is saved on the device as the best.

## Levels and randomness

The seed places the five rocks: their angles, distances, sizes and heights, and Punch's start between two of them. The mountain is always in the middle.

## Scope

### Must have (ships this week)

- [x] Walk, tiptoe, jump, groom, startle, befriend, follow
- [x] Day timer, win and lose, restart with a new seed
- [x] Procedural macaques, Punch's plush, rocks and enclosure
- [x] Trust bars, a day clock and sunset light
- [x] Title card with the dedication, pause, ending card
- [x] The lantern ending

### Cut if late

- [ ] Touch controls (joystick + buttons)
- [ ] Sounds

### Later (backlog, not this week)

- Friends grooming each other while they wait
- A photo mode for the ending

## Assets

None: primitives, `@g/materials` presets and a generated sky.

## Test plan

- [x] A scripted player that **wins** (several seeds)
- [x] A scripted player that **loses** (runs about and never grooms)
- [x] `assertDeterministic` over a full scripted run
- [x] Pure rules tested on plain numbers
- [x] View smoke test: dress the world and run frames through `createGameLoop` on NullEngine
- [x] Game-specific: idle does nothing and doesn't start the day; running in startles; tiptoeing in doesn't; friends follow Punch; the seed changes the layout

## Open questions

None.
