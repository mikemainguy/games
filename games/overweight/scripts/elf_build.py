"""Builds the starting elf.blend: a rigged, skinned elf with sockets, guides and starter clips.

Run once to make the file; after that the .blend is the source and a designer edits it by hand.
It refuses to overwrite a file that exists unless you pass --force. ELF_MODEL.md explains the rig.

  Blender -b --factory-startup --python games/overweight/scripts/elf_build.py -- games/overweight/art/elf.blend [--force]
"""
import os, sys
import bpy
from mathutils import Matrix, Vector

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from elf_mesh import Builder  # noqa: E402
from elf_rig import BONES, MATERIALS, SOCKETS, COLLIDER, HELD_PRESENT  # noqa: E402
from elf_clips import CLIPS  # noqa: E402

args = sys.argv[sys.argv.index("--") + 1:]
OUT = os.path.abspath(args[0])
if os.path.exists(OUT) and "--force" not in args:
    sys.exit(f"{OUT} exists: it may hold a designer's work. Pass --force to replace it.")

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.fps = 24
scene.unit_settings.system = "METRIC"


def collection(name, render=True):
    c = bpy.data.collections.new(name)
    scene.collection.children.link(c)
    c.hide_render = not render
    return c


ELF, GUIDES = collection("Elf"), collection("Guides", render=False)

# --- skeleton ---------------------------------------------------------------
data = bpy.data.armatures.new("Elf_Armature")
data.display_type = "STICK"
rig = bpy.data.objects.new("Elf_Rig", data)
ELF.objects.link(rig)
rig.show_in_front = True
bpy.context.view_layer.objects.active = rig
bpy.ops.object.mode_set(mode="EDIT")
for name, (head, tail, parent, deform) in BONES.items():
    b = data.edit_bones.new(name)
    b.head, b.tail, b.roll, b.use_deform = head, tail, 0, deform
    if parent:
        b.parent = data.edit_bones[parent]
        b.use_connect = Vector(head) == Vector(BONES[parent][1]) and not name.startswith("Hat_1")
bpy.ops.object.mode_set(mode="OBJECT")
segments = {n: (Vector(h), Vector(t)) for n, (h, t, _, _) in BONES.items()}

# --- materials ----------------------------------------------------------------
mats = {}
for name, rgb in MATERIALS.items():
    m = bpy.data.materials.new(name)
    bsdf = m.node_tree.nodes["Principled BSDF"]
    bsdf.inputs["Base Color"].default_value = (*rgb, 1)
    bsdf.inputs["Roughness"].default_value = 0.8
    m.diffuse_color = (*rgb, 1)
    mats[name] = m


def part_object(name, materials, build):
    mesh = bpy.data.meshes.new(name)
    obj = bpy.data.objects.new(name, mesh)
    ELF.objects.link(obj)
    for m in materials:
        mesh.materials.append(mats[m])
    b = Builder()
    build(b, {m: i for i, m in enumerate(materials)})
    weights = b.finish(mesh, segments)
    for bone in BONES:
        if BONES[bone][3]:
            group = obj.vertex_groups.new(name=bone)
            for index, w in weights.get(bone, []):
                group.add([index], w, "REPLACE")
    obj.parent = rig
    obj.modifiers.new("Armature", "ARMATURE").object = rig
    return obj


def side_parts(b, m, x, s):
    sh, el, wr, tip = (segments[f"UpperArm.{s}"][0], segments[f"LowerArm.{s}"][0], segments[f"Hand.{s}"][0], segments[f"Hand.{s}"][1])
    arm = [f"Shoulder.{s}", f"UpperArm.{s}", f"LowerArm.{s}"]
    b.tube([sh - (el - sh) * 0.15, sh, el, wr], [0.055, 0.055, 0.045, 0.04], arm, m["Elf_Tunic"], segments=10)
    b.sphere((wr + tip) / 2, 0.05, [f"Hand.{s}"], m["Elf_Red"], scale=(1, 0.8, 1.1), segments=10)
    leg = [f"UpperLeg.{s}", f"LowerLeg.{s}"]
    b.tube([(0.09 * x, 0, 0.27), (0.09 * x, 0, 0.16), (0.09 * x, 0, 0.08)], [0.05, 0.045, 0.04], leg, m["Elf_White"], segments=10)
    for z in (0.13, 0.2):  # red stripes on the stockings
        b.ring((0.09 * x, 0, z), 0.048, 0.012, leg, m["Elf_Red"], segments=12, sides=6)
    foot = [f"Foot.{s}", f"Toe.{s}"]
    b.tube([(0.09 * x, 0.05, 0.04), (0.09 * x, -0.02, 0.045), (0.09 * x, -0.12, 0.04), (0.09 * x, -0.19, 0.075), (0.09 * x, -0.2, 0.1)],
           [(0.055, 0.045), (0.06, 0.05), (0.05, 0.035), (0.025, 0.02), 0], foot, m["Elf_Dark"], segments=10)


def body(b, m):
    trunk = ["Hips", "Spine", "Chest"]
    b.tube([(0, 0, 0.13), (0, 0, 0.2), (0, 0, 0.33), (0, 0, 0.46), (0, 0, 0.56)],
           [(0.27, 0.23), (0.24, 0.2), (0.19, 0.16), (0.16, 0.14), (0.1, 0.09)], trunk, m["Elf_Tunic"], segments=16)
    b.ring((0, 0, 0.13), 0.255, 0.025, ["Hips"], m["Elf_White"], scale_y=0.85, segments=24)  # fur hem
    b.ring((0, 0, 0.3), 0.2, 0.025, ["Hips", "Spine"], m["Elf_Dark"], scale_y=0.85, segments=24)  # belt
    b.box((0, -0.19, 0.3), (0.08, 0.03, 0.06), ["Hips"], m["Elf_Brass"])  # buckle
    for x, s in ((1, "L"), (-1, "R")):
        side_parts(b, m, x, s)


def head(b, m):
    b.sphere((0, 0, 0.73), 0.18, ["Head"], m["Elf_Skin"], segments=16)
    b.sphere((0, -0.18, 0.71), 0.035, ["Head"], m["Elf_Red"], segments=8)  # nose
    for x, s in ((1, "L"), (-1, "R")):
        b.sphere((0.065 * x, -0.16, 0.77), 0.025, ["Head"], m["Elf_Dark"], scale=(1, 0.6, 1.3), segments=8)  # eyes
        h, t = segments[f"Ear.{s}"]
        b.tube([h - (t - h) * 0.1, h + (t - h) * 0.4, t], [(0.045, 0.02), (0.04, 0.015), 0], ["Head", f"Ear.{s}"], m["Elf_Skin"], segments=8)


def hat(b, m):
    chain = ["Head", "Hat_1", "Hat_2", "Hat_3"]
    path = [segments["Hat_1"][0] + Vector((0, 0, -0.01)), segments["Hat_2"][0], segments["Hat_3"][0], segments["Hat_3"][1]]
    b.tube(path, [0.155, 0.1, 0.06, 0.015], chain, m["Elf_Red"], segments=16)
    b.ring((0, 0.005, 0.85), 0.155, 0.035, ["Head"], m["Elf_White"], segments=24)  # brim
    b.sphere(segments["Hat_3"][1] + Vector((0, 0.02, 0)), 0.05, ["Hat_3"], m["Elf_White"], segments=10)  # bobble


def scarf(b, m):
    b.ring((0, 0, 0.55), 0.11, 0.035, ["Chest", "Neck"], m["Elf_Red"], scale_y=0.9, segments=20)
    h1, t1 = segments["Scarf_1"]
    t2 = segments["Scarf_2"][1]
    b.tube([h1 + Vector((0, 0, 0.02)), t1, t2], [(0.045, 0.015)] * 3, ["Chest", "Scarf_1", "Scarf_2"], m["Elf_Red"], segments=8)


part_object("Elf_Body", ["Elf_Tunic", "Elf_White", "Elf_Dark", "Elf_Brass", "Elf_Red"], body)
part_object("Elf_Head", ["Elf_Skin", "Elf_Red", "Elf_Dark"], head)
part_object("Elf_Hat", ["Elf_Red", "Elf_White"], hat)
part_object("Elf_Scarf", ["Elf_Red"], scarf)

# --- sockets: empties on bones -------------------------------------------------
bpy.context.view_layer.update()
for name, (bone, at) in SOCKETS.items():
    e = bpy.data.objects.new(name, None)
    e.empty_display_type, e.empty_display_size = "PLAIN_AXES", 0.06
    ELF.objects.link(e)
    e.parent, e.parent_type, e.parent_bone = rig, "BONE", bone
    h, t = segments[bone]
    where = Vector(at) if at else (h + t) / 2 if bone != "Hat_3" else t + Vector((0, 0.02, 0))
    bpy.context.view_layer.update()
    e.matrix_world = Matrix.Translation(where)

# --- guides (not exported) -------------------------------------------------------
bpy.ops.mesh.primitive_uv_sphere_add(radius=COLLIDER["radius"], location=COLLIDER["centre"])
collider = bpy.context.object
collider.name, collider.display_type = "Guide_Collider", "WIRE"
bpy.ops.mesh.primitive_cube_add(size=HELD_PRESENT, location=(0, 0, 0.92 + HELD_PRESENT / 2))
present = bpy.context.object
present.name, present.display_type = "Guide_HeldPresent", "WIRE"
for g in (collider, present):
    for c in g.users_collection:
        c.objects.unlink(g)
    GUIDES.objects.link(g)
    g.hide_render = g.hide_select = True

# --- clips ---------------------------------------------------------------------------
def pose_at(frame, dirs, drop):
    for pb in rig.pose.bones:
        pb.rotation_mode = "QUATERNION"
        pb.rotation_quaternion, pb.location = (1, 0, 0, 0), (0, 0, 0)
    rig.pose.bones["Hips"].location = (0, drop, 0)  # Hips points up: its local Y is world up
    for name in BONES:
        if name not in dirs:
            continue
        bpy.context.view_layer.update()
        pb = rig.pose.bones[name]
        current = pb.matrix.copy()
        turn = current.to_3x3().col[1].rotation_difference(Vector(dirs[name]).normalized())
        pb.matrix = Matrix.Translation(current.translation) @ (turn.to_matrix() @ current.to_3x3()).to_4x4()
    bpy.context.view_layer.update()
    for pb in rig.pose.bones:
        pb.keyframe_insert("rotation_quaternion", frame=frame, group=pb.name)
        pb.keyframe_insert("location", frame=frame, group=pb.name)


rig.animation_data_create()
for clip, (loops, keys) in CLIPS.items():
    action = bpy.data.actions.new(clip)
    action.use_fake_user = True
    rig.animation_data.action = action
    for frame, dirs, drop in keys:
        pose_at(frame, dirs, drop)
    action.use_frame_range, action.use_cyclic = True, loops
    action.frame_range = (keys[0][0], keys[-1][0])
rig.animation_data.action = bpy.data.actions["Idle"]
for pb in rig.pose.bones:  # leave the rig in its rest pose, not mid-clip
    pb.rotation_quaternion, pb.location = (1, 0, 0, 0), (0, 0, 0)
scene.frame_start, scene.frame_end = 0, 48

os.makedirs(os.path.dirname(OUT), exist_ok=True)
bpy.ops.wm.save_as_mainfile(filepath=OUT)
print(f"wrote {OUT}: {len(BONES)} bones, {len(CLIPS)} clips")
