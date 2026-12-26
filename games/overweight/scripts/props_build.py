"""Builds the first art/props.blend: the workshop's fixed props (PROPS_MODEL.md), for the toy-workshop look (dec-9s71jy8).

Each prop is a root object at the origin, its parts children of it, facing +Y (Blender's Back view looks at its
front: the glTF export turns +Y into the game's -z, towards the camera). Materials are named Prop_<look>, and the
game repaints each part with its own material of that name (src/view/workshop/looks.ts), so the colours here are
only for Blender's viewport.

  Blender -b --factory-startup --python games/overweight/scripts/props_build.py -- games/overweight/art/props.blend [--force]
"""
import math, os, sys
import bmesh
import bpy
from mathutils import Matrix

args = sys.argv[sys.argv.index("--") + 1:]
OUT = os.path.abspath(args[0])
if os.path.exists(OUT) and "--force" not in args:
    sys.exit(f"{OUT} exists: it's the source now. Pass --force to start over.")

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
props = bpy.data.collections.new("Props")
scene.collection.children.link(props)

COLOURS = {
    "clock house": (0.36, 0.2, 0.12),
    "wainscot": (0.3, 0.17, 0.1),
    "brass": (0.85, 0.62, 0.25),
    "iron": (0.08, 0.07, 0.07),
    "lamp glass": (1.0, 0.8, 0.45),
    "cream": (0.93, 0.88, 0.76),
    "leaf": (0.2, 0.36, 0.2),
}


def material(look):
    name = f"Prop_{look}"
    m = bpy.data.materials.get(name) or bpy.data.materials.new(name)
    m.use_nodes = True
    m.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = (*COLOURS[look], 1)
    return m


def mesh_object(name, bm, look, parent, bevel=0.0):
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    obj = bpy.data.objects.new(name, me)
    props.objects.link(obj)
    obj.parent = parent
    me.materials.append(material(look))
    if bevel:
        mod = obj.modifiers.new("bevel", "BEVEL")
        mod.width, mod.segments, mod.limit_method = bevel, 2, "ANGLE"
    for p in me.polygons:
        p.use_smooth = bevel > 0
    return obj


def box(name, size, at, look, parent, bevel=0.0, rot_y=0.0):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1)
    bmesh.ops.scale(bm, vec=size, verts=bm.verts)
    if rot_y:
        bmesh.ops.rotate(bm, cent=(0, 0, 0), matrix=Matrix.Rotation(rot_y, 3, "Y"), verts=bm.verts)
    bmesh.ops.translate(bm, vec=at, verts=bm.verts)
    return mesh_object(name, bm, look, parent, bevel)


def lathe(name, profile, at, look, parent, segments=24):
    """Spins a (radius, z) profile round Z."""
    bm = bmesh.new()
    verts = [bm.verts.new((r, 0, z)) for r, z in profile]
    for a, b in zip(verts, verts[1:]):
        bm.edges.new((a, b))
    bmesh.ops.spin(bm, geom=bm.verts[:] + bm.edges[:], cent=(0, 0, 0), axis=(0, 0, 1), angle=math.tau, steps=segments, use_merge=True)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
    bmesh.ops.translate(bm, vec=at, verts=bm.verts)
    obj = mesh_object(name, bm, look, parent)
    for p in obj.data.polygons:
        p.use_smooth = True
    return obj


def ball(name, radius, at, look, parent, scale=(1, 1, 1)):
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=12, v_segments=8, radius=radius)
    bmesh.ops.scale(bm, vec=scale, verts=bm.verts)
    bmesh.ops.translate(bm, vec=at, verts=bm.verts)
    obj = mesh_object(name, bm, look, parent)
    for p in obj.data.polygons:
        p.use_smooth = True
    return obj


def torus(name, major, minor, at, look, parent):
    bpy.ops.mesh.primitive_torus_add(major_radius=major, minor_radius=minor, location=at, rotation=(math.pi / 2, 0, 0))
    obj = bpy.context.active_object
    obj.name, obj.parent = name, parent
    obj.data.materials.append(material(look))
    for c in obj.users_collection:
        c.objects.unlink(obj)
    props.objects.link(obj)
    return obj


def root(name):
    obj = bpy.data.objects.new(name, None)
    props.objects.link(obj)
    return obj


# --- The lantern: origin at the middle of its glass. The bracket runs back (-Y) to the wall.
lantern = root("Prop_Lantern")
box("Lantern_Glass", (0.17, 0.17, 0.24), (0, 0, 0), "lamp glass", lantern)
for x in (-0.095, 0.095):
    for y in (-0.095, 0.095):
        box("Lantern_Post", (0.03, 0.03, 0.3), (x, y, 0), "iron", lantern, bevel=0.006)
box("Lantern_Base", (0.25, 0.25, 0.045), (0, 0, -0.165), "iron", lantern, bevel=0.01)
lathe("Lantern_Cap", [(0.0, 0.29), (0.03, 0.27), (0.08, 0.22), (0.16, 0.16), (0.17, 0.145), (0.0, 0.145)], (0, 0, 0), "iron", lantern, segments=4)
ball("Lantern_Finial", 0.03, (0, 0, 0.31), "brass", lantern)
torus("Lantern_Ring", 0.045, 0.012, (0, 0, 0.37), "iron", lantern)
box("Lantern_Arm", (0.03, 0.34, 0.03), (0, -0.17, 0.42), "iron", lantern, bevel=0.006)
box("Lantern_Plate", (0.1, 0.02, 0.16), (0, -0.34, 0.42), "iron", lantern, bevel=0.005)

# --- The dispatch bell: origin at its middle, 0.5 m across the mouth and 0.45 m high, with its crown and clapper.
bell = root("Prop_Bell")
lathe("Bell_Body", [
    (0.0, 0.2), (0.07, 0.2), (0.1, 0.17), (0.11, 0.1), (0.12, 0.02), (0.15, -0.08), (0.21, -0.17),
    (0.25, -0.215), (0.25, -0.225), (0.22, -0.22), (0.18, -0.16), (0.12, -0.06), (0.09, 0.1), (0.0, 0.14),
], (0, 0, 0), "brass", bell, segments=28)
torus("Bell_Crown", 0.05, 0.018, (0, 0, 0.245), "brass", bell)
ball("Bell_Clapper", 0.045, (0, 0, -0.19), "iron", bell)
box("Bell_Clapper_Rod", (0.015, 0.015, 0.25), (0, 0, -0.06), "iron", bell)

# --- The cuckoo clock's case: origin at the middle of its case, 1.1 m wide and 1.2 m tall, front at +Y 0.1. The
# game draws the dial and its hand in front of it.
clock = root("Prop_Clock")
box("Clock_Case", (1.0, 0.18, 1.0), (0, 0, -0.05), "clock house", clock, bevel=0.02)
box("Clock_Frame", (0.86, 0.04, 0.86), (0, 0.08, -0.05), "wainscot", clock, bevel=0.015)  # front at 0.1, behind the game's dial at 0.12
for side in (-1, 1):
    box("Clock_Roof", (0.78, 0.3, 0.07), (side * 0.3, 0, 0.66), "wainscot", clock, bevel=0.012, rot_y=side * 0.62)
box("Clock_Gable", (0.5, 0.15, 0.3), (0, 0, 0.55), "clock house", clock, bevel=0.01)
box("Clock_Cuckoo_Door", (0.16, 0.03, 0.2), (0, 0.09, 0.56), "cream", clock, bevel=0.01)
ball("Clock_Cuckoo", 0.05, (0, 0.13, 0.52), "brass", clock, scale=(1, 1.3, 0.9))
for x in (-0.42, -0.21, 0.21, 0.42):
    ball("Clock_Leaf", 0.09, (x, 0.08, 0.5 - abs(x) * 0.55), "leaf", clock, scale=(1.3, 0.35, 0.7))
ball("Clock_Bird", 0.11, (0, 0.1, 0.82), "leaf", clock, scale=(1.4, 0.4, 0.8))
box("Clock_Pendulum_Rod", (0.025, 0.02, 0.55), (0, 0.05, -0.83), "brass", clock)
ball("Clock_Pendulum", 0.1, (0, 0.06, -1.12), "brass", clock, scale=(1, 0.25, 1.25))
for x in (-0.25, 0.25):
    box("Clock_Chain", (0.012, 0.012, 0.6), (x, 0.03, -0.85 + abs(x) * 0.2), "iron", clock)
    lathe("Clock_Weight", [(0.0, 0.12), (0.035, 0.1), (0.05, 0.02), (0.045, -0.08), (0.02, -0.12), (0.0, -0.13)], (x, 0.03, -1.27 + abs(x) * 0.4), "brass", clock, segments=10)

# UVs for the textured woods, and apply the bevels.
for obj in props.all_objects:
    if obj.type != "MESH":
        continue
    bpy.context.view_layer.objects.active = obj
    for mod in list(obj.modifiers):
        bpy.ops.object.modifier_apply(modifier=mod.name)
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.uv.smart_project(angle_limit=math.radians(66), island_margin=0.02)
    bpy.ops.object.mode_set(mode="OBJECT")

# Side by side in the viewport (the game places each at its own origin, so they're moved back before export).
for i, r in enumerate((lantern, bell, clock)):
    r.location.x = i * 1.5

os.makedirs(os.path.dirname(OUT), exist_ok=True)
bpy.ops.wm.save_as_mainfile(filepath=OUT)
print(f"wrote {OUT}")
