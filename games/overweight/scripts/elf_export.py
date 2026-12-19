"""Exports elf.glb from elf.blend, after checking it still has what the game reads (ELF_MODEL.md).

Only the "Elf" collection is exported (never "Guides"). The .blend is never saved.

  Blender -b games/overweight/art/elf.blend --python games/overweight/scripts/elf_export.py -- <out/elf.glb>
"""
import os, sys
import bpy

args = sys.argv[sys.argv.index("--") + 1:]
OUT = os.path.abspath(args[0])

REQUIRED_BONES = ["Root", "Hips", "Head", "Hand.L", "Hand.R", "Hat_1", "Hat_2", "Hat_3"]
REQUIRED_CLIPS = ["Idle", "Walk", "Carry", "CarryWalk", "Jump", "Grab", "Toss"]
REQUIRED_NODES = ["Elf_Rig", "Socket_Carry", "Socket_Hand.L", "Socket_Hand.R"]

problems = []
rig = bpy.data.objects.get("Elf_Rig")
if not rig or rig.type != "ARMATURE":
    sys.exit("no armature called Elf_Rig")
if any(abs(s - 1) > 1e-6 for s in rig.scale) or rig.location.length > 1e-6:
    problems.append(f"Elf_Rig must sit at the origin with scale 1 (it's at {tuple(rig.location)}, scale {tuple(rig.scale)}): apply transforms")
problems += [f"missing bone {b}" for b in REQUIRED_BONES if b not in rig.data.bones]
problems += [f"missing clip {c}" for c in REQUIRED_CLIPS if c not in bpy.data.actions]
problems += [f"missing object {n}" for n in REQUIRED_NODES if n not in bpy.data.objects]
elf = bpy.data.collections.get("Elf")
if not elf:
    sys.exit("no collection called Elf")
for obj in elf.all_objects:
    if obj.type == "MESH" and not any(m.type == "ARMATURE" and m.object == rig for m in obj.modifiers):
        problems.append(f"{obj.name} isn't skinned to Elf_Rig (no Armature modifier)")
if problems:
    sys.exit("elf.blend doesn't match ELF_MODEL.md:\n  " + "\n  ".join(problems))

# Measure the rest pose: feet on the floor, about 1.2 m to the bobble.
rig.animation_data.action = None
for pb in rig.pose.bones:
    pb.rotation_quaternion, pb.location = (1, 0, 0, 0), (0, 0, 0)
bpy.context.view_layer.update()
deps = bpy.context.evaluated_depsgraph_get()
zs = []
for obj in elf.all_objects:
    if obj.type == "MESH":
        ev = obj.evaluated_get(deps)
        zs += [(ev.matrix_world @ v.co).z for v in ev.to_mesh().vertices]
        ev.to_mesh_clear()
print(f"rest pose: lowest {min(zs):.3f} m, highest {max(zs):.3f} m")

bpy.ops.object.select_all(action="DESELECT")
for obj in elf.all_objects:
    obj.hide_set(False)
    obj.select_set(True)
os.makedirs(os.path.dirname(OUT), exist_ok=True)
bpy.ops.export_scene.gltf(
    filepath=OUT,
    export_format="GLB",
    use_selection=True,
    export_yup=True,
    export_apply=False,
    export_skins=True,
    export_animations=True,
    export_animation_mode="ACTIONS",
    export_force_sampling=True,
    export_frame_range=False,
    export_def_bones=False,
    export_morph=False,
    export_materials="EXPORT",
)
print(f"wrote {OUT} ({os.path.getsize(OUT) // 1024} KB): clips {', '.join(a.name for a in bpy.data.actions)}")
