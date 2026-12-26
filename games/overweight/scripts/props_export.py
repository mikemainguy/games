"""Exports props.glb from props.blend, after checking it still has what the game reads (PROPS_MODEL.md).

Only the "Props" collection is exported. Each prop's root goes back to the origin for export (in the .blend they
stand side by side); the .blend is never saved.

  Blender -b games/overweight/art/props.blend --python games/overweight/scripts/props_export.py -- <out/props.glb>
"""
import os, sys
import bpy

args = sys.argv[sys.argv.index("--") + 1:]
OUT = os.path.abspath(args[0])

REQUIRED = ["Prop_Lantern", "Prop_Bell", "Prop_Clock"]
LOOKS = {"clock house", "wainscot", "brass", "iron", "lamp glass", "cream", "leaf"}

props = bpy.data.collections.get("Props")
if not props:
    sys.exit("no collection called Props")
problems = [f"missing prop {n}" for n in REQUIRED if n not in bpy.data.objects]
for obj in props.all_objects:
    if obj.type != "MESH":
        continue
    top = obj
    while top.parent:
        top = top.parent
    if top.name not in REQUIRED:
        problems.append(f"{obj.name} isn't under a prop's root ({', '.join(REQUIRED)})")
    for m in obj.data.materials:
        if not m or not m.name.startswith("Prop_") or m.name[5:] not in LOOKS:
            problems.append(f"{obj.name}: material {m.name if m else None} isn't Prop_<look> with a look the game knows ({', '.join(sorted(LOOKS))})")
if problems:
    sys.exit("props.blend doesn't match PROPS_MODEL.md:\n  " + "\n  ".join(problems))

for name in REQUIRED:
    bpy.data.objects[name].location = (0, 0, 0)
bpy.ops.object.select_all(action="DESELECT")
for obj in props.all_objects:
    obj.hide_set(False)
    obj.select_set(True)
os.makedirs(os.path.dirname(OUT), exist_ok=True)
bpy.ops.export_scene.gltf(
    filepath=OUT,
    export_format="GLB",
    use_selection=True,
    export_yup=True,
    export_apply=True,
    export_animations=False,
    export_materials="EXPORT",
)
print(f"wrote {OUT} ({os.path.getsize(OUT)} bytes)")
