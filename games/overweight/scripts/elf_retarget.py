"""Copies clips from a humanoid GLB (Mixamo bone names, e.g. Tripo's auto-rig) onto the elf's own rig.

Each mapped bone takes the source bone's turn away from its rest, in world space, so it works when the
two rests are alike (Tripo rigs the elf in the A-pose it was uploaded in). Bones with no source (the hat,
ears and scarf) follow their parents. Hips keep only their rise and fall: the physics moves the elf.
Writes the clips into a copy of elf.blend, named "<prefix><clip>"; the source .blend is never saved.

  Blender -b games/overweight/art/elf.blend --python games/overweight/scripts/elf_retarget.py -- <source.glb> <out.blend> [prefix]
"""
import re, sys
import bpy
from mathutils import Matrix, Vector

args = sys.argv[sys.argv.index("--") + 1:]
SOURCE, OUT = args[0], args[1]
PREFIX = args[2] if len(args) > 2 else "Tripo_"

MAP = {"Hips": "Hips", "Spine": "Spine", "Spine2": "Chest", "Neck": "Neck", "Head": "Head"}
for side, s in (("Left", "L"), ("Right", "R")):
    MAP.update({f"{side}Shoulder": f"Shoulder.{s}", f"{side}Arm": f"UpperArm.{s}", f"{side}ForeArm": f"LowerArm.{s}",
                f"{side}Hand": f"Hand.{s}", f"{side}UpLeg": f"UpperLeg.{s}", f"{side}Leg": f"LowerLeg.{s}",
                f"{side}Foot": f"Foot.{s}", f"{side}ToeBase": f"Toe.{s}"})

target = bpy.data.objects["Elf_Rig"]
before = set(bpy.data.objects)
actions_before = set(bpy.data.actions)
bpy.ops.import_scene.gltf(filepath=SOURCE)
source = next(o for o in set(bpy.data.objects) - before if o.type == "ARMATURE")
clips = [a for a in bpy.data.actions if a not in actions_before]


def plain(name):
    return re.sub(r"^.*[:_]", "", name) if ":" in name or name.startswith("mixamorig") else name


src_of = {}
for b in source.data.bones:
    if plain(b.name) in MAP:
        src_of[MAP[plain(b.name)]] = b.name
missing = [t for t in MAP.values() if t not in src_of]
print("mapped", len(src_of), "bones; no source for", missing or "none")

rest_world = lambda arm, name: (arm.matrix_world @ arm.data.bones[name].matrix_local).to_quaternion()
src_rest = {t: rest_world(source, s) for t, s in src_of.items()}
tgt_rest = {t: rest_world(target, t) for t in src_of}
hips_rest_z = (source.matrix_world @ source.data.bones[src_of["Hips"]].head_local).z
scale = target.data.bones["Hips"].head_local.z / hips_rest_z if hips_rest_z else 1
order = [b.name for b in target.data.bones]  # parents come before children

target.animation_data_create()
for clip in clips:
    source.animation_data.action = clip
    if source.animation_data.action_slot is None and clip.slots:
        source.animation_data.action_slot = clip.slots[0]
    start, end = (int(round(f)) for f in clip.frame_range)
    action = bpy.data.actions.new(PREFIX + re.sub(r"\W+", "_", clip.name).strip("_"))
    action.use_fake_user = True
    target.animation_data.action = action
    for frame in range(start, end + 1):
        bpy.context.scene.frame_set(frame)
        for pb in target.pose.bones:
            pb.rotation_mode = "QUATERNION"
            pb.rotation_quaternion, pb.location = (1, 0, 0, 0), (0, 0, 0)
        hips = source.pose.bones[src_of["Hips"]]
        rise = ((source.matrix_world @ hips.head).z - hips_rest_z) * scale
        target.pose.bones["Hips"].location = (0, rise, 0)  # Hips points up: local Y is world up
        for name in order:
            if name not in src_of:
                continue
            bpy.context.view_layer.update()
            sp = source.pose.bones[src_of[name]]
            delta = (source.matrix_world @ sp.matrix).to_quaternion() @ src_rest[name].inverted()
            pb = target.pose.bones[name]
            want = delta @ tgt_rest[name]
            here = target.matrix_world.inverted() @ (target.matrix_world @ pb.matrix)
            pb.matrix = Matrix.Translation(here.translation) @ (target.matrix_world.inverted().to_quaternion() @ want).to_matrix().to_4x4()
        bpy.context.view_layer.update()
        for pb in target.pose.bones:
            pb.keyframe_insert("rotation_quaternion", frame=frame - start, group=pb.name)
            pb.keyframe_insert("location", frame=frame - start, group=pb.name)
    print(f"{action.name}: {end - start + 1} frames")

for obj in set(bpy.data.objects) - before:
    bpy.data.objects.remove(obj, do_unlink=True)
for clip in clips:
    bpy.data.actions.remove(clip)
target.animation_data.action = None
bpy.ops.wm.save_as_mainfile(filepath=OUT, copy=True)
print("wrote", OUT)
