"""Make hen.glb from the user's SK_Chicken.blend, adding the clips it lacks: Flap and Glide.

At rest her wings are spread level, and her own clips fold them. Flap beats them from that pose:
up high with the forearms trailing, then down hard with the tips flicking; Glide holds them out,
rippling. Her body keeps her Idle pose. The .blend itself is never saved.

  Blender -b <media/chicken/Chicken/SK_Chicken.blend> --python scripts/hen.py -- <out/hen.glb> [preview-dir]
"""
import math, sys
import bpy, mathutils

args = sys.argv[sys.argv.index("--") + 1:]
OUT, PREVIEW = args[0], (args[1] if len(args) > 1 else None)
arm = next(o for o in bpy.data.objects if o.type == "ARMATURE")
bones = arm.pose.bones
FORWARD = mathutils.Vector((0, 1, 0))  # her length runs along the armature's Y: up and down strokes turn about it
UP = mathutils.Vector((0, 0, 1))
WING = ["Clavicle", "UpperArm", "Forearm", "Hand"]
SIDES = {"L": -1, "R": 1}  # a turn about +Y by -a lifts the left wing (+X) and by +a the right


def turn(bone, axis, degrees):
    """The bone's rotation, in its own rest frame, for a turn about an armature axis."""
    rest = bone.bone.matrix_local.to_3x3().normalized()
    r = mathutils.Matrix.Rotation(math.radians(degrees), 3, axis)
    return (rest.inverted() @ r @ rest).to_quaternion()


def hold_idle(action, frames):
    """Every bone but the wings holds Idle's first pose."""
    arm.animation_data.action = bpy.data.actions["Idle"]
    bpy.context.scene.frame_set(1)
    pose = {b.name: (b.location.copy(), b.rotation_quaternion.copy(), b.scale.copy()) for b in bones}
    arm.animation_data.action = action
    for b in bones:
        if any(f"-{s}-{w}" in b.name for s in SIDES for w in WING + ["Hand_end"]):
            continue
        loc, rot, scale = pose[b.name]
        for f in frames:
            b.location, b.rotation_quaternion, b.scale = loc, rot, scale
            for path in ("location", "rotation_quaternion", "scale"):
                b.keyframe_insert(path, frame=f)


def wings(frame, upper, fore, hand, sweep=0.0):
    """Both wings at one frame: upper arm raised `upper`° (and swept forward `sweep`°), forearm and hand bent on from it."""
    for side, s in SIDES.items():
        p = f"CHICKEN_-{side}-"
        ua = bones[p + "UpperArm"]
        ua.rotation_quaternion = turn(ua, UP, -s * sweep) @ turn(ua, FORWARD, s * upper)
        bones[p + "Forearm"].rotation_quaternion = turn(bones[p + "Forearm"], FORWARD, s * fore)
        bones[p + "Hand"].rotation_quaternion = turn(bones[p + "Hand"], FORWARD, s * hand)
        bones[p + "Clavicle"].rotation_quaternion = (1, 0, 0, 0)
        for n in ("Clavicle", "UpperArm", "Forearm", "Hand"):
            bones[p + n].keyframe_insert("rotation_quaternion", frame=frame)


def clip(name, keys):
    action = bpy.data.actions.new(name)
    action.use_fake_user = True
    hold_idle(action, [keys[0][0], keys[-1][0]])
    for frame, *pose in keys:
        wings(frame, *pose)
    return action


arm.animation_data_create()
# One beat in 8 frames (24 fps): (frame, upper arm, forearm, hand, sweep) in degrees; the last frame repeats the first.
clip("Flap", [(1, 70, -10, -15, 5), (3, 20, 15, 10, -5), (5, -40, 10, 25, -10), (7, 15, -35, -20, 5), (9, 70, -10, -15, 5)])
clip("Glide", [(1, 12, -4, 6), (13, 6, 2, -4), (25, 12, -4, 6)])

if PREVIEW:
    sc = bpy.context.scene
    sc.render.engine = "BLENDER_WORKBENCH"
    sc.render.resolution_x, sc.render.resolution_y = 320, 260
    cam = bpy.data.objects.new("cam", bpy.data.cameras.new("cam"))
    sc.collection.objects.link(cam)
    sc.camera = cam
    c = mathutils.Vector((0, 0, 0.3))
    cam.location = c + mathutils.Vector((0.9, -1.3, 0.45))
    cam.rotation_euler = (c - cam.location).to_track_quat("-Z", "Y").to_euler()
    for name, frames in (("Flap", (1, 3, 5, 7)), ("Glide", (1,))):
        arm.animation_data.action = bpy.data.actions[name]
        for f in frames:
            sc.frame_set(f)
            sc.render.filepath = f"{PREVIEW}/{name}_{f}.png"
            bpy.ops.render.render(write_still=True)

arm.animation_data.action = bpy.data.actions["Idle"]
bpy.ops.export_scene.gltf(filepath=OUT, export_format="GLB", export_animation_mode="ACTIONS", export_force_sampling=True)
print("EXPORTED", OUT, sorted(a.name for a in bpy.data.actions))
