# For Punch

- **Slug:** `punch`
- **Spec written:** 2026-12-12 · **Reworked:** 2026-12-12 into a guided journey (dec-2wc4h9x, dec-w4t8p29; iss-r72fcnm)
- **Target ship date:** 2026-12-18
- **Platforms:** desktop, mobile
- **Multiplayer:** none

## Why this game

A memorial. Punch was a Japanese macaque at Ichikawa City Zoo in Japan, born in 2025. His mother turned him away, and he carried a plush orangutan everywhere he went. In 2026 the world watched him slowly find his place in the troop. He died on December 11, 2026.

It's a **reflection on resilience, not a casual game** (dec-w4t8p29): the player relives his day, from alone to belonging, and the story is about holding on and reaching out. There's no timer, no score and nothing to lose (dec-2wc4h9x). The plush is described, never branded, and Punch is drawn as an original, procedural character (pri-dyp04t4). Narration retells his story gently; it adds no new facts about him.

## Pitch

One continuous day as Punch, a baby macaque who never lets go of his orange plush. A gentle third-person voice tells his story as you go: you walk up to each of the six monkeys and groom them, and each one stays. Quiet places in the enclosure hold small memories. As friends join, the light warms toward evening; when the whole troop sits with him, you let a lantern go, and the sky fills with more.

## The journey

1. **Morning.** Punch alone with his plush; the others busy with their own day.
2. **Reaching out.** Coming near a monkey for the first time is noticed ("Sometimes slow is brave").
3. **Grooming.** Hold E beside a monkey. It warms to him (it turns to look at him, a small heart) and then stays, following him.
4. **Belonging.** Each friend warms the light. Memory spots (the summit, a quiet corner by the fence, the foot of the mountain, the edge where the troop gathers, open ground) each hold one line.
5. **Evening.** The whole troop gathers around him at dusk. "Let a lantern go." Space releases his lantern, and dozens follow. A memorial card: thanks, then the dedication.

## Controls

| Action | Keyboard | Touch | XR |
|---|---|---|---|
| Walk (camera-relative) | ←↑↓→ or WASD | drag the stick (bottom left) | – |
| Jump; at the end, let the lantern go | Space | Jump button | – |
| Groom | hold E | hold Groom button | – |
| Turn the camera | drag with the mouse | drag the scene | – |
| Pause | Esc or P | ❚❚ button | – |

**Input:** `{ x: -1..1, z: -1..1, jump: boolean, groom: boolean }`, in world axes. The view maps screen directions with `screenToWorld`.

## How it ends

- **The end:** all six monkeys are friends. Punch rests, the troop gathers and the sky turns to dusk. After 2 s the player can press Space (a fresh press) to let his lantern go; the others rise from all around, and the memorial card follows.
- **No losing:** wandering forever changes nothing; trust never falls.
- **Again:** the memorial card, or the pause card, starts the day again with the next seed.

## Entities

| Entity | Physics body | Behaviour |
|---|---|---|
| Ground | static cylinder, radius 13 | The enclosure floor |
| Wall | 20 static boxes in a ring | Keeps everyone inside |
| Mountain | 3 static cylinders, tops at 1, 2 and 3 | Climbed one jump at a time; one monkey sits on top |
| Rocks | 5 static cylinders, tops 0.6–1.1 | One monkey sits on each |
| Punch | dynamic sphere, radius 0.3 | Walks toward a target velocity; jumps; grooms; doesn't collide with other monkeys |
| Troop monkeys (6) | dynamic spheres, radius 0.4 | Shy: stay home, glance sideways at Punch, turning to face him as trust grows. Friend: follow Punch to a place in a ring around him |
| Memory spots (5) | none (points in the layout) | Found within 1.2 m on their level; each once |

Monkeys only collide with the terrain (collision groups), so friends never shove Punch off a ledge.

## Rules

- **Approach:** the first time Punch comes within 3 m of a shy monkey, the story notices.
- **Groom:** hold Groom while sitting still within 1.2 m of a shy monkey on the same level. Trust fills in 2.5 s. Letting go keeps the trust earned so far; nothing takes it away.
- **Friend:** at full trust.
- **Light:** the sun follows the story's progress (friends / troop), not a clock.

## Story and media

`src/view/story.ts` holds the narration as data: each moment has an id, its text, and an optional `media` slot (an image or short video from R2 via the asset pipeline, iss-aqq2ez1). Media of the real Punch must be licensed, with source and credit recorded (dec-w4t8p29). Sound is iss-yq3c09y: the user's theme (`theme.mp3`, from media/audio/Theme-2.mp3) loops behind the day from Begin, through `@g/audio`, pausing with the game; ambience and cues are still to come.

## Levels and randomness

The seed places the five rocks: their angles, distances, sizes and heights, Punch's start between two of them, and the ground memory spots relative to them. The mountain is always in the middle; the lookout memory is its summit.

## Scope

### Must have (ships this week)

- [x] Walk, jump, groom, befriend, follow
- [x] Narration, memory spots, body language instead of bars, light from progress
- [x] The lantern the player lets go, and the memorial card
- [x] Paper sky lanterns that glow and flicker; flowers and fruit along the wall from Chapter V (dec-k9ey8j7)
- [x] Procedural macaques, Punch's plush, rocks and enclosure
- [x] Title card with the dedication, pause

### Punch's story, then free play (dec-xy9rrg6)

A first visit plays Punch's real life in five chapters, told through the one day: I A Difficult Beginning (July 2025: born, abandoned, hand-raised; a narrated opening over the enclosure), II Oran-Mama (January 2026: on Monkey Mountain, alone with his plush; until his first approach), III The World Watching (February 2026: #HangInTherePunch; until the first friend), IV Growing Up (spring 2026: until the whole troop), V Farewell (December 2026: dusk, the lantern, the dedication). The story plays itself: Punch acts out each chapter, and the player only clicks the lines on (no walking or camera). Each chapter begins automatically when its milestone is reached; its title fades in over play, which never stops, and the story never goes back (pri-jg82kvj). The cause of his death stays out of the game, and his death is told, never shown.

Once the story has reached the memorial card on a device, later visits (and "Walk through the day again") start in free play: the same day with no titles or chapter narration, every memory spot open; the title card offers "Replay Punch's story". `?story=1` or `?story=0` chooses.

- [x] The forward-only chapter engine and the title fade (iss-pvva81h)
- [x] The plush as the anchor in every chapter: hug, one arm while grooming, lap from dusk (iss-53bmysb)
- [x] A ladder: each chapter needs the one before it; each memory spot opens with its chapter
- [x] The album: a "Remember" prompt at each chapter and memory spot opens a slideshow of photos and videos (`src/view/album.ts`); the memorial card offers the whole album. Placeholder pictures until the real ones arrive
- [x] Each chapter's narration, from the user's outline (`CHAPTER_LINES` in `src/view/story.ts`)
- [ ] Visitors at the railing in Chapter III, flowers and fruit in Chapter V
- [ ] The real photos for the album

### Next (iss-r72fcnm and after)

- [ ] Media at story moments (needs the R2 pipeline and licensed sources)
- [x] Music: the user's theme, looped behind the day (iss-yq3c09y)
- [ ] Ambient sound and cues (iss-yq3c09y)
- [x] Touch controls (stick, Jump, Groom)

### Later

- Friends grooming each other while they wait

## Assets

None yet: primitives, `@g/materials` presets and a generated sky.

## Test plan

- [x] A scripted player walks the whole journey to the released lantern (several seeds)
- [x] No failure: running laps for a long time ends nothing and takes nothing away
- [x] Every memory spot found once
- [x] `assertDeterministic` over a scripted run
- [x] Pure rules and layout tested on plain numbers
- [x] The story tells every moment in order, each once (except "another friend")
- [x] View smoke test through `createGameLoop` on NullEngine, to the lanterns

## Open questions

- The dedication's facts (dates) are waiting on the user's confirmation (ver-d7fzzre).
