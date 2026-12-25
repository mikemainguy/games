# The elf model

How the elf's Blender file is put together, what the game will read from its GLB, and what you can change freely. It's written for whoever iterates on the model: you, or a designer who has never seen the code.

The game draws it behind `?elf=glb` (`src/view/glbElf.ts`), loading `elf.glb` from R2. Without the switch, or when the file doesn't load, it draws the primitive elf (`src/view/elf.ts`). This file is the contract the GLB has to meet.

## Files

| File | What it is | Where it lives |
|---|---|---|
| `art/elf.blend` | The source: mesh, rig, sockets, guides and clips. Edit this one. | In git (`games/overweight/art/`): source art is source code (pri-qvkqcvq). Put any textures it uses next to it, with relative paths. |
| `elf.glb` | What the game loads, exported from the .blend | `games/overweight/assets/elf.glb` (gitignored), then `pnpm assets:sync overweight` puts it in R2 |
| `scripts/elf_build.py` | Built the first `elf.blend` from code (`elf_rig.py` has the bones, sizes and colours, `elf_clips.py` the poses, `elf_mesh.py` the shapes and weights) | In git |
| `scripts/elf_export.py` | Checks the .blend against this contract, then writes the GLB | In git |

**The .blend is the source now.** `elf_build.py` made the first version and won't overwrite an existing file unless you pass `--force`, so hand edits are safe. Re-run it only to start over.

```sh
B=/Applications/Blender.app/Contents/MacOS/Blender
# start over (replaces the file):
$B -b --factory-startup --python games/overweight/scripts/elf_build.py -- games/overweight/art/elf.blend --force
# export after editing (checks first; never saves the .blend):
$B -b games/overweight/art/elf.blend --python games/overweight/scripts/elf_export.py -- games/overweight/assets/elf.glb
pnpm assets:sync overweight   # the first time, fill in the manifest entry's source and license
```

## Size, units and axes

- **Metres, scale 1.** The rig object `Elf_Rig` sits at the origin with no rotation and scale 1. Apply transforms before exporting: the export script refuses a rig that has moved or been scaled.
- **Blender axes:** +Z is up and the elf faces **-Y** (Blender's Front view looks at its face). Its left side is **+X**, so `.L` bones are on +X. The glTF exporter turns this into glTF's +Y up and +Z forward, which is the way the game's elf faces when its heading is 0.
- **Feet on the floor:** the soles are at Z = 0, and the origin is between the feet. The game places the model at the sim elf's centre minus 0.35 m, the ball's radius: the height its centre rests at on a floor. (It spawns 2 cm higher, at 0.37 m, and drops.)
- **Height:** about 0.91 m to the top of the head and 1.22 m to the hat's bobble at rest.

Two numbers come from the game's physics (`src/sim/elf.ts`). Changing them means changing the game, so keep the model to them:

| Number | Value | Why it matters |
|---|---|---|
| Collider | A 0.35 m ball, its centre resting 0.35 m up (the guide shows it at its 0.37 m spawn height) | What actually bumps into things. Keep the body roughly inside it, or the elf will look like it passes through walls. The `Guide_Collider` wireframe shows it. |
| Carry line | 0.92 m up | The bottom of anything held overhead. The top of the head is there, so a present rests on the hat's brim. The `Guide_HeldPresent` wireframe is a 0.45 m present on it. |

## Collections

- **Elf:** everything that's exported: the rig, the four meshes and the sockets.
- **Guides:** wireframes for scale, never exported (`Guide_Collider`, `Guide_HeldPresent`). They're unselectable so they don't get in the way. Turn that off in the outliner if you want to move them.

## Meshes

Four meshes, all children of `Elf_Rig`, each with an Armature modifier pointing at it:

| Object | Parts | Materials |
|---|---|---|
| `Elf_Body` | Tunic with fur hem, belt and buckle, sleeves, mittens, striped stockings, curly-toed boots | Elf_Tunic, Elf_White, Elf_Dark, Elf_Brass, Elf_Red |
| `Elf_Head` | Head, nose, eyes, pointed ears | Elf_Skin, Elf_Red, Elf_Dark |
| `Elf_Hat` | Floppy hat, brim, bobble | Elf_Red, Elf_White |
| `Elf_Scarf` | The loop and the tail hanging in front | Elf_Red |

You can split, join, remodel or add meshes freely. Every mesh in the Elf collection must be skinned to `Elf_Rig` (the export checks this). The game will reach them through the skeleton and the sockets, not by mesh name.

**Materials** are flat colours from the game's palette (`src/view/palette.ts`), set as Principled BSDF base colours. Keep the names: the game may tint by name (one elf per player in co-op, say `Elf_Tunic`). Textures are fine. Keep them small: the whole GLB is about 260 KB now, and under 1 MB is the aim.

**Weights:** each part was weighted by distance to its bones, so joints bend smoothly. Rigid bits (eyes, nose, buckle, bobble) follow a single bone. Repaint whatever you like.

## Skeleton

29 bones. Names are case-sensitive. **The game reads the names in bold**, so keep them. Others can be renamed, added or removed, as long as no clip relies on them.

```
Root                      (not a deform bone; on the floor, between the feet)
└─ **Hips**               pelvis; moving it up and down is how clips crouch and bob
   ├─ Spine ─ Chest
   │          ├─ Neck ─ **Head**
   │          │         ├─ **Hat_1** ─ **Hat_2** ─ **Hat_3**   the floppy hat; flops back when carrying
   │          │         └─ Ear.L, Ear.R
   │          ├─ Scarf_1 ─ Scarf_2                  the scarf's tail
   │          └─ Shoulder.L ─ UpperArm.L ─ LowerArm.L ─ **Hand.L**   (and .R)
   └─ UpperLeg.L ─ LowerLeg.L ─ Foot.L ─ Toe.L      (and .R; the toe is the boot's curl)
```

- **Rest pose:** an A-pose, arms 40° below level, so the shoulders deform well both raised and lowered.
- **Roll:** all bones have roll 0, mirrored left and right, so posing with X-mirror on works.
- **The hat chain** (Hat_1–3) is the elf's personality: it lags in the walk and flops down the back when something is held overhead, so it stays out of the way of the carry line. Secondary motion (a spring or jiggle in the game) would drive these three bones.

## Sockets

Empties parented to bones, exported as glTF nodes. The game may attach things to them, so keep the names. It attaches nothing yet: the sim holds loads up itself, at 0.90 m to their bottom, close to `Socket_Carry`. Moving them is fine.

| Empty | On | What attaches there |
|---|---|---|
| `Socket_Carry` | Root, 0.92 m up | The bottom middle of what's carried overhead. It doesn't move with the arms: the sim decides where a held thing is, so the hands should come up to meet it. |
| `Socket_Hand.L` / `Socket_Hand.R` | Hand.L / Hand.R | The middle of each mitten: the match, a stick, effects |
| `Socket_HatTip` | Hat_3 | The bobble: a bell, sparkles, a jingle sound's position |

## Clips

Blender actions, exported as glTF animations at 24 fps. **The game looks clips up by these names** (`src/view/elfClips.ts` chooses them). Their poses are first-pass placeholders, made to be reanimated:

| Clip | Loops | Frames | When the game plays it |
|---|---|---|---|
| `Idle` | yes | 0–48 | Standing, hands empty: breathing, hat sway |
| `Walk` | yes | 0–12 | Moving at 3.2 m/s (the sim's walking speed). The game plays it faster or slower with the elf's speed, from half to 1.6 times. |
| `Carry` | yes | 0–48 | Standing with something overhead: arms up to the carry line, hat flopped |
| `CarryWalk` | yes | 0–12 | Moving with something overhead |
| `Jump` | no | 0–12 | Leaving the ground empty-handed: crouch, spring, tuck; holds its last frame until landing. With a load the elf keeps playing Carry. |
| `Grab` | no | 0–10 | Picking something up: reach down and forward, then lift overhead (ends in Carry's pose) |
| `Toss` | no | 0–14 | Letting go, whether thrown or set down: wind up, throw forward, arms down (ends near Idle) |

- **Looping clips** end on the same pose they start with.
- **Don't move `Root` in a clip** (no root motion): the physics moves the elf, and the clip only poses it.
- **Adding a clip:** make a new action with a fake user (the shield icon) so it's saved and exported. Clips the game doesn't know about are harmless.
- **Being wrapped up or splashed** isn't a clip: the game swaps the elf for a parcel, or hides it.

## Borrowing motions from Tripo

`scripts/elf_retarget.py` copies clips from any humanoid GLB with Mixamo bone names onto `Elf_Rig`, keeping our skeleton, sockets and names. It maps 21 bones; the hat, ears and scarf follow their parents. Tested 2026-12-19 (fnd-vxrma5g): upload an unrigged export of the elf, have Tripo rig it as a biped with the `mixamo` spec, apply presets, and download each clip.

```sh
$B -b games/overweight/art/elf.blend --python games/overweight/scripts/elf_retarget.py -- <clip.glb> <out.blend> [prefix]
```

The clips arrive as `Tripo_<name>` actions next to ours. Rename one to a game clip name (`Walk`, say) when it's good enough, and trim it to the frames you want. `media/overweight/elf_tripo.blend` (an untracked experiment) holds the first try: walk and idle work, while lift_heavy squats through the floor and pitch_baseball turns sideways.

## Checks the export makes

`elf_export.py` stops with a list of problems if any of these fail:

- there's an `Elf` collection;
- `Elf_Rig` is an armature at the origin with scale 1;
- the bold bones exist;
- the seven clips exist;
- the sockets exist;
- every mesh in `Elf` is skinned to the rig.

It also prints the lowest and highest points at rest, so you can see the feet are still at about 0 and the size hasn't drifted.

## Still to do

- **Make the GLB elf the default:** once you've played it with `?elf=glb`, remove the switch (and draw the primitive elf only when the file doesn't load).
- **The Hat chain's secondary motion** (a spring on Hat_1–3), and the hands following `Socket_Carry` exactly.
- **Real animation** over the placeholder poses.
- **Co-op tints** per player (a material per elf).
