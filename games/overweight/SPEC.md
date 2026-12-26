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
| Walk (the camera looks in from the front) | ←↑↓→ or WASD | – (later) | – |
| Jump (held: hop again on landing) | Space | – | – |
| Pick up the nearest thing (20 kg at most) / put it down; walk and press E to throw | E | – | – |
| Restart the room | R | – | – |
| Pause | Esc or P | – | – |

**Input:** `{ x: -1..1, z: -1..1, jump: boolean, grab: boolean }` (`grab` is the press, not the hold)

## Win and lose

- **Win a room:** the elf reaches the exit (a sensor beyond the door or bridge). The weigh station is won by ringing the dispatch bell with the needle in the green.
- **Splash:** falling into the cocoa starts the room again, without counting a wrap.
- **Win the slice:** all four rooms done. A card shows the total time and how many times you were wrapped.
- **Lose a room:** its clock reaches zero. The wrapping machine boxes the elf (about 2 s), and the room resets to its start. There are no lives, and no shift restarts (que-7bhjwmg).
- **Restart:** R resets the current room at once. The clock restarts too.

## Entities

| Entity | Physics body | Behaviour |
|---|---|---|
| Elf | dynamic puck (`@g/physics` `createPuck`), a 30 kg ball | Walks by impulses, jumps, carries one thing (up to 20 kg) overhead on a lock joint. It is a weight like any other. |
| Balance beam | dynamic box on a `HingeConstraint` to the wall, angle limited | The scale, the lift and the door all hang off one. Its angle is the gauge. |
| Pan, cage or basket | dynamic, hanging from a beam end on a `BallAndSocketConstraint` | Holds whatever is put in it, and stays level by hanging. |
| Door or hatch | dynamic box on a `PrismaticConstraint` (vertical), linked to a beam end by a `DistanceConstraint` rod | Rises as its beam end goes up. |
| Lift-bridge deck | dynamic box on a vertical `PrismaticConstraint`, linked to a beam by a rod | Rises out of the cocoa as its beam end goes up. |
| Mail sack, present, crate | dynamic box, 3–30 kg; each is stencilled with its weight in pounds, and the HUD names what's nearest with it | Carried, dropped, thrown, stacked. |
| Ice block | dynamic box. Its mass and size fall as it melts, four times as fast once the room's fire is lit | A counterweight that runs out on its own. |
| Stick, match | dynamic boxes. A match goes into the pocket when picked up. A fireplace lights when the elf reaches it with a match and three sticks lie in its hearth; the sticks burn | Firewood: warming the room is a job of its own. |
| Ramp | a solid plank on a hinge at its middle (ramp.ts), with a bin fixed beside each end; the elf walks on it | A seesaw you're part of: where you stand tips it. |
| Snowball | dynamic sphere. Mass and radius grow as it rolls on snow | A counterweight you size by rolling it. |
| Walls, floors, steps | static boxes; the open front is invisible glass | |
| Exit | static trigger | Ends the room. |

## Rooms (this release: Shift 1 plus one Department)

Each room is a cutaway "dollhouse" set, seen from a fixed camera that eases along after the elf, with the wall nearest you open (invisible glass keeps things in).

**The workshop look** (dec-9s71jy8, behind `?look=new` until the user approves it): the rooms as a toy-workshop dollhouse on a felt-covered table. It has wallpaper over wood panelling, floorboards, brass beams, plank crates, ribboned presents, tied sacks, twine ropes, and cream cut edges where the front wall would be. A warm lamp casts shadows, with ambient occlusion and a little bloom. The Chimney Lift also has a brick chimney breast, a night window and two lanterns. The lanterns, the dispatch bell and the cuckoo clock's case are modelled in Blender (`art/props.blend`, PROPS_MODEL.md). Only the drawing changes: every collider is the same box.

**Weights are shown in pounds** (the user, 2026-12-25): every box (crate, present, sack, ice block) is stencilled with its weight in whole pounds, the ice block's counting down as it melts, and the HUD and hints use pounds too. The sim weighs in kilograms, and the room descriptions below give its numbers in kg, except the Weigh Station, whose weights are set in pounds.

1. **Chimney Lift** (2:30). The way out is a hatch off a loft, too high to jump to, and the hatch is locked. A lift deck, stacked with crates of 4, 7, 10 and 14 kg (heavier is bigger, and each is stencilled with its weight), hangs by a rope from one end of a beam up the chimney; a counterweight bucket hangs from the other end, in guides right beside the deck. Climb onto the deck (two low steps, so you can carry a crate up) and the bucket has to outweigh everything on it, you (30 kg) included: more than 31 kg of crates. The key sits in a heavy iron cup at the tip of a second balance, running front to back along the left wall; on its short arm hangs a bucket with the heaviest crate, 19 kg, in it, and that holds the key up out of reach. Lift the crate out and the key comes down (put back anything over about 6 kg and it goes up again). An elf carries one thing at a time, so set the crate down, take the key (it goes into your pocket, not your hands), then carry the 19 up onto the lift: 19 + 14 in its bucket takes you up (or all four of the others, 35 kg). The hatch unlocks when you reach it. Step off the lift with its bucket loaded and the lift goes up without you, but that bucket comes down where you can unload it. *Teaches: carrying, beams, taking weight off as well as putting it on, that the elf weighs something, and that which crate matters.* (This replaced a door that rose when three equal sacks were thrown in a pan: weight didn't matter there, only the count.)
2. **Wrapping Room** (2:30). The door is up on a loft in the back corner, and a 9 m plank on a trestle could be a ramp to it, but it's the wrong way round: a 42 kg block of ice in the bin at its loft end holds that end on the floor, and the far end is up out of reach, its bin holding a small iron weight (5 kg). In the cold the ice melts far too slowly for the clock, so light the fire: gather the three sticks lying about the room into the fireplace (set them down in the hearth: a throw arcs into the mantel), take the match off the stool beside it, and step up to the hearth. The sticks burn. In the warm the ice melts four times as fast, and once it's down to about 5 kg the iron wins and the ramp tips over, its top end at the loft. Now climb it, but you weigh 30 kg: just past the trestle your weight tips it back, and you ride it down. Load the low end's bin first: the two 15 kg presents (one isn't enough) hold it while you walk up and step off onto the loft. Even in the warm the melt takes about a minute, on purpose (dec-cj246tj): light the fire late and the clock runs out, so a replay lights it first and loads the presents while the ice melts. *Teaches: ice as a clock, a job before the puzzle, and that you're part of the balance as you move.* (Until December 2026 the door hung from a beam and rose as the ice melted, warmed first by a cocoa pot and then by the fire; a ramp you walk up makes your own weight the puzzle.)
3. **Cocoa Boiler** (2:00). Up on a mezzanine, a vat of cocoa lies between you and the exit, with a lift-bridge deck sunk in it. Its beam has unequal arms: the deck on the short one, a pan on the long one, hanging beside the mezzanine. Roll a snowball in the drift below, carry it up and throw it in: the deck rises. But it has to hold you as well, so the snowball must weigh more than 16 kg, and you can't lift more than 20. *Teaches: snowballs, "just right".*
4. **Weigh Station** (3:00; this release ships only this stage of the Toy Testing Hall). The sleigh's pallet hangs from a scale whose ends hang below its pivot, so the beam settles at an angle that shows how far off the load is (about 0.05 rad a kilogram, settling in about 5 s). Against the 52 lbs allowance, pick presents of 6, 10, 12, 16, 18 and 22 lbs to make exactly 52 (22 + 18 + 12, or 18 + 16 + 12 + 6). The weights are set in even pounds, so a wrong load is at least 2 lbs (0.9 kg) off, outside the green's ±0.6 kg. Throw them onto the pallet from the loading step, then ring the bell. Ringing it off the green, or while the needle's still swinging, just bonks. *Uses everything.*

## Scoring

The time per room and in total, and the number of wraps. Your best total is saved on the device (`createBest`). There's no leaderboard.

## Levels and randomness

The rooms are handmade, so there's no seed for layout. The seed only shuffles the order the crates sit in on the lift, and the presents' order. Everything random comes from `createRng(seed)`. `?room=cocoa` (or lift, wrapping, weigh) starts in that room.

## Scope

### Must have (ships 2026-12-22)

- [x] The elf: walking, jumping, carrying one thing, physics weight
- [x] Beam, pan and door built from real joints. The gauge is the beam's angle.
- [x] Melting ice (mass and size go down) and growing snowballs (mass and size go up)
- [x] Rooms 1–3, the room clock, the wrapping machine and reset, the exit, room-to-room progress
- [x] The Toy Testing Hall, or at least its weigh station
- [x] Results card (times, wraps, best), title card, pause
- [ ] Comic look with primitives and `@g/materials`: an elf built in code (hat, ears, scarf), a cuckoo clock in every room, snow outside (first pass: flat colours, the elf and the clocks; no `@g/materials` or snow outside yet)

### Cut if late

- [x] The Toy Testing Hall's first stage (ship only the weigh station)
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

- [ ] A scripted player that **wins** every room (and the slice), on several seeds (done for seed 1)
- [x] A scripted player that **loses** a room (the clock runs out), and the room resets to its start
- [x] **Determinism:** the same seed and inputs give the same result (`assertDeterministic`)
- [x] **Physics:** the beam balances by mass (equal loads level, the heavier side goes down), ice melts lighter, snowballs grow heavier
- [x] **Rules:** clock, wrap, reset, exit, carrying (pick up the nearest thing, one at a time)
- [x] **View smoke test:** every room dresses and renders frames on `NullEngine`
