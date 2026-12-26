# The workshop's props model

The fixed props of the toy-workshop look (dec-9s71jy8), modelled in Blender: what's in the file, what the game reads from its GLB, and what you can change freely. It's written for whoever iterates on the props.

The game uses them behind `?look=new` (`src/view/workshop/props.ts`), loading `props.glb` from R2. Without the file, the workshop look draws code-built stand-ins (`liftDecor.ts`, `dressWorkshop.ts`).

## Files

| File | What it is | Where it lives |
|---|---|---|
| `art/props.blend` | The source. Edit this one. | In git (`games/overweight/art/`, pri-qvkqcvq) |
| `props.glb` | What the game loads | `games/overweight/assets/props.glb` (gitignored), then `pnpm assets:sync overweight` puts it in R2 |
| `scripts/props_build.py` | Built the first `props.blend` from code. It won't overwrite the file unless you pass `--force`. | In git |
| `scripts/props_export.py` | Checks the .blend against this contract, then writes the GLB | In git |

```sh
B=/Applications/Blender.app/Contents/MacOS/Blender
# start over (replaces the file):
$B -b --factory-startup --python games/overweight/scripts/props_build.py -- games/overweight/art/props.blend --force
# export after editing (checks first; never saves the .blend):
$B -b games/overweight/art/props.blend --python games/overweight/scripts/props_export.py -- games/overweight/assets/props.glb
pnpm assets:sync overweight   # keep elf.glb in assets/ too (pnpm assets:pull overweight), or it leaves the manifest
```

## The contract

- **Three props, each a root object** in the `Props` collection, with every part a child of it: `Prop_Lantern`, `Prop_Bell`, `Prop_Clock`. The game copies the file once for each prop it places, and keeps only that prop's root.
- **Origins and facing:** each prop is modelled at its root's origin, facing **+Y** (Blender's Back view looks at its front; the glTF export turns +Y into the game's -z, towards the camera). The export moves the roots back to the origin; in the .blend they stand side by side so you can see them.
- **Metres, scale 1.**
- **Materials are named `Prop_<look>`**, where `<look>` is one of `clock house`, `wainscot`, `brass`, `iron`, `lamp glass`, `cream`, `leaf`. The game repaints every part with the workshop's own material of that name (`src/view/workshop/looks.ts`), so the props match the room. The colours in the .blend are only for the viewport. A new look needs an entry in `LOOKS` and in the export script's list.
- **UVs:** the woods are textured, so keep UVs on every mesh (the build script uses Smart UV Project).

| Prop | Origin | Size | Where the game puts it |
|---|---|---|---|
| `Prop_Lantern` | The middle of its glass. The bracket runs back (-Y) 0.34 m to its wall plate. | About 0.26 m across and 0.6 m tall | The Chimney Lift, either side of the chimney (`liftDecor.ts`), each with a warm point light |
| `Prop_Bell` | The middle of the bell | 0.5 m across the mouth, 0.45 m high | In place of the Weigh Station's dispatch bell |
| `Prop_Clock` | The middle of its case | 1.0 m by 1.0 m case, 0.18 m deep; the roof's peak 0.75 m above the origin; the pendulum and weights hang about 1.3 m below | Behind every room's cuckoo clock dial. **The game draws the dial and its hand** 0.12 m in front of the origin, so keep the case's front within 0.1 m of it. |

Keep the file small: it's about 300 KB now.
