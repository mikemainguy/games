"""Make a neighbour's GLB (goat.glb, fox.glb, raven.glb) from the user's animal models in media/chicken/.

Keeps only the clips the game plays (renamed to what neighbours.ts asks for) and shrinks the textures to
TEXTURE px, so the file stays small. The goat and fox are .blend files with their clips as actions; the raven is an
FBX mesh with each clip in its own FBX (the -IP files: in place), which are imported onto the mesh's armature, without the clip files' keys on the armature
object itself (their 0.01 scale would shrink the raven to a point).
The source is never saved.

  Blender -b <media/chicken/Goat/SK_Goat.blend> --python scripts/animals.py -- goat <out/goat.glb>
  Blender -b <media/chicken/Fox/SK_Fox.blend> --python scripts/animals.py -- fox <out/fox.glb>
  Blender -b --factory-startup --python scripts/animals.py -- raven <out/raven.glb> <media/chicken/Raven>
"""
import os, sys
import bpy
from bpy_extras import anim_utils

args = sys.argv[sys.argv.index("--") + 1:]
KIND, OUT = args[0], args[1]
TEXTURE = 1024

# Each animal's clips: the name the game uses -> the source's action (or, for the raven, its FBX).
CLIPS = {
    "goat": {"Idle": "idle", "Idle2": "idle2", "Walk": "walk", "Kick": "rear kick"},
    "fox": {"Idle": "Idle", "Walk": "WalkSlow_F", "Laugh": "Laughs_a", "Bark": "Bark"},
    "raven": {"Idle": "Stand_00-IP", "Idle2": "Stand_01-IP", "Walk": "Loco_Walk-IP", "Hop": "Loco_Hooping-IP", "Flap": "Loco_Flying_Flapping-IP"},
}[KIND]


def raven(folder):
    """The raven's mesh, its textures on a fresh material, and each clip imported onto its armature."""
    for o in list(bpy.data.objects):
        bpy.data.objects.remove(o)
    bpy.ops.import_scene.fbx(filepath=os.path.join(folder, "Meshes", "Raven.fbx"))
    arm = next(o for o in bpy.data.objects if o.type == "ARMATURE")
    kept = set(bpy.data.objects)
    for name, src in CLIPS.items():
        before = set(bpy.data.actions)
        bpy.ops.import_scene.fbx(filepath=os.path.join(folder, "Animations", f"{src}.fbx"))
        action = next(iter(set(bpy.data.actions) - before))
        action.name = src
        # Its keys on the armature object itself carry the clip file's own scale (0.01): drop them, keep the bones'.
        for slot in action.slots:
            curves = anim_utils.action_get_channelbag_for_slot(action, slot).fcurves
            for curve in [c for c in curves if not c.data_path.startswith("pose.bones")]:
                curves.remove(curve)
        for o in set(bpy.data.objects) - kept:
            bpy.data.objects.remove(o)
    textures = os.path.join(folder, "Textures")
    mat = bpy.data.materials.new("M_Raven")
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes["Principled BSDF"]
    links = mat.node_tree.links
    def image(file, colour=True):
        node = mat.node_tree.nodes.new("ShaderNodeTexImage")
        node.image = bpy.data.images.load(os.path.join(textures, file))
        if not colour:
            node.image.colorspace_settings.name = "Non-Color"
        return node
    links.new(image("Raven_BaseColor.png").outputs["Color"], bsdf.inputs["Base Color"])
    links.new(image("Raven_Roughness.png", False).outputs["Color"], bsdf.inputs["Roughness"])
    normal = mat.node_tree.nodes.new("ShaderNodeNormalMap")
    links.new(image("Raven_Normal.png", False).outputs["Color"], normal.inputs["Color"])
    links.new(normal.outputs["Normal"], bsdf.inputs["Normal"])
    for o in bpy.data.objects:
        if o.type == "MESH":
            o.data.materials.clear()
            o.data.materials.append(mat)
    return arm


arm = raven(args[2]) if KIND == "raven" else next(o for o in bpy.data.objects if o.type == "ARMATURE")
wanted = {src: name for name, src in CLIPS.items()}
missing = set(wanted) - {a.name for a in bpy.data.actions}
assert not missing, f"no such clips: {missing}"
for action in list(bpy.data.actions):
    if action.name in wanted:
        action.name = wanted[action.name]
        action.use_fake_user = True
    else:
        bpy.data.actions.remove(action)
arm.animation_data_create()  # the exporter only looks for clips on an armature that has animation data
arm.animation_data.action = None  # an active action can be left out of the export (the raven's Idle was)

for img in bpy.data.images:
    if img.size[0] > TEXTURE:
        img.scale(TEXTURE, TEXTURE * img.size[1] // img.size[0])

bpy.ops.export_scene.gltf(
    filepath=OUT, export_format="GLB", export_animations=True, export_animation_mode="ACTIONS",
    export_apply=False, export_yup=True,
)
print("WROTE", OUT, sorted(CLIPS))
