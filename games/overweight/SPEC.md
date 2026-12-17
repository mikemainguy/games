# Overweight (working title)

- **Slug:** `overweight`
- **Spec written:** 2026-12-17
- **Target ship date:** 2026-12-22 (a scheduled release: live just after midnight Eastern, iss-fhqvpn0)
- **Platforms:** desktop
- **Multiplayer:** none in this release. Co-op (2–4 players in a Discord voice call, authoritative) is the next one (iss-xq488kr), so the sim is written so another player's elf can join later.
- **Vrek:** iss-69e79yc (the concept), que-1gn1cef (ship a small solo slice before Christmas), que-gyasqee (elves), que-7bhjwmg (wrap and reset)

## Pitch

It's the night before the launch, and the sleigh is overweight. You're an elf locked in the workshop after a mix-up. Get through each department before its cuckoo clock runs out, using scales, pulleys and counterweights that run through the walls, where too much weight is just as bad as too little.

## Core loop

1. Read the room: what's heavy, what's light, and which beam lifts what.
2. Carry, push or roll things onto a pan, or take them off, and watch the beam and its door, lift or bridge move.
3. Get it just right before the clock runs out, and walk out the exit.
4. If the clock runs out, the wrapping machine wraps you up (comic) and the room starts again.

## Controls

| Action | Keyboard | Touch | XR |
|---|---|---|---|
| Walk (relative to the camera) | ←↑↓→ or WASD | – (later) | – |
| Jump | Space | – | – |
| Pick up / put down the nearest thing | E | – | – |
| Restart the room | R | – | – |
| Pause | Esc or P | – | – |

**Input:** `{ x: -1..1, z: -1..1, jump: boolean, grab: boolean }` (`grab` is the press, not the hold)

## Win and lose

- **Win a room:** the elf reaches the exit (a sensor beyond the door, lift top or bridge).
- **Win the slice:** all four rooms done. A card shows the total time and how many times you were wrapped.
- **Lose a room:** its clock reaches zero. The wrapping machine boxes the elf (about 2 s), and the room resets to its start. There are no lives, and no shift restarts (que-7bhjwmg).
- **Restart:** R resets the current room at once. The clock restarts too.

## Entities

| Entity | Physics body | Behaviour |
|---|---|---|
| Elf | dynamic puck (`@g/physics` `createPuck`), capsule-ish ball, 30 kg | Walks by impulses, jumps, carries one thing held in front by a joint. It is a weight like any other. |
| Balance beam | dynamic box on a `HingeConstraint` to the wall, angle limited | The scale, the lift and the door all hang off one. Its angle is the gauge. |
| Pan, cage or basket | dynamic, hanging from a beam end on a `BallAndSocketConstraint` | Holds whatever is put in it, and stays level by hanging. |
| Door or hatch | dynamic box on a `PrismaticConstraint` (vertical), linked to a beam end by a `DistanceConstraint` rod | Rises as its beam end goes up. |
| Drawbridge | dynamic box on a `HingeConstraint`, linked to a beam end by a rod | Lowers as its beam end goes up. |
| Mail sack, present, toy | dynamic box, 5–10 kg, labelled with its weight | Carried, dropped, stacked. |
| Ice block | dynamic box. Its mass and size fall as it melts, faster near a heater | A counterweight that runs out on its own. |
| Snowball | dynamic sphere. Mass and radius grow as it rolls on snow | A counterweight you size by rolling it. |
| Walls, floors, chutes | static boxes | |
| Exit | static trigger | Ends the room. |

## Rooms (this release: Shift 1 plus one Department)

Each room is a cutaway "dollhouse" set, seen from a fixed camera, with the wall nearest you open.

1. **Mail Room** (2:00). The exit hatch hangs from one end of a beam through the wall; on your side, a pan. A chute drops mail sacks of 8 kg each. Load the pan until the hatch rises, but not so far that the beam tips and the hatch slams down on the far side. *Teaches: carrying, beams, adding weight.*
2. **Wrapping Room** (2:00). The exit is on a balcony. A lift cage hangs from a beam over a fixed counterweight basket, and the cage is too heavy: a big ice block sits in it. Push the ice under the heat lamp to melt it faster, or out of the cage. The moment the cage with you in it is lighter than the basket, it rises. *Teaches: taking weight off, ice as a clock.*
3. **Cocoa Boiler** (2:00). A drawbridge over a vat of cocoa is held up by a beam. Its pan is high up, at the bottom of a chute. Roll a snowball in the snow drift until it's heavy enough to lower the bridge, yet small enough to fit the chute's opening (marked). *Teaches: snowballs, "just right".*
4. **Toy Testing Hall** (Department, 5:00). Two stages: a lift as in the Wrapping Room, whose counterweight basket is also the pan of a door's beam, then the **weigh station**. Load presents onto the sleigh's cargo pallet until its scale needle sits in the green band, then ring the dispatch bell. *Uses everything.*

## Scoring

The time per room and in total, and the number of wraps. Your best total is saved on the device (`createBest`). There's no leaderboard.

## Levels and randomness

The rooms are handmade, so there's no seed for layout. The seed only decides small comic touches: which labels the sacks get, and the order of the presents in the chute. Everything random comes from `createRng(seed)`.

## Scope

### Must have (ships 2026-12-22)

- [ ] The elf: walking, jumping, carrying one thing, physics weight
- [ ] Beam, pan and door built from real joints. The gauge is the beam's angle.
- [ ] Melting ice (mass and size go down) and growing snowballs (mass and size go up)
- [ ] Rooms 1–3, the room clock, the wrapping machine and reset, the exit, room-to-room progress
- [ ] The Toy Testing Hall, or at least its weigh station
- [ ] Results card (times, wraps, best), title card, pause
- [ ] Comic look with primitives and `@g/materials`: an elf built in code (hat, ears, scarf), a cuckoo clock in every room, snow outside

### Cut if late

- [ ] The Toy Testing Hall's first stage (ship only the weigh station)
- [ ] The heat lamp (the ice melts at one rate)
- [ ] Sounds (cuckoo, wrap, beam creak)

### Later (backlog, not this release)

- Shift 2 (Reindeer Stables, Ice Workshop, Chimney Lift) and the Launch Pad finale
- Co-op for 2–4 players in a Discord voice call, with the house laid out for the crew's size, chutes that split the crew, ice floors, frosted windows and periscopes (iss-xq488kr)
- Touch controls; a rigged elf model; a Discord result card

## Assets

| Asset | Kind | Source |
|---|---|---|
| Everything | meshes and materials | Primitives and `@g/materials` presets, built in code |

## Test plan

- [ ] A scripted player that **wins** every room (and the slice), on several seeds
- [ ] A scripted player that **loses** a room (the clock runs out), and the room resets to its start
- [ ] **Determinism:** the same seed and inputs give the same result (`assertDeterministic`)
- [ ] **Physics:** the beam balances by mass (equal loads level, the heavier side goes down), ice melts lighter, snowballs grow heavier
- [ ] **Rules:** clock, wrap, reset, exit, carrying (pick up the nearest thing, one at a time)
- [ ] **View smoke test:** every room dresses and renders frames on `NullEngine`
