"""Make a carried item's GLB (megaphone.glb) from the user's .blend in media/chicken/.

The .blend holds one root empty named after the item (`Megaphone`) with the item's meshes under it, and an empty
`Grab` under it too: where her beak holds it (the pivot of the ball-and-socket joint she carries it by). The root's
origin is its body's. Metres; the front faces Blender -y, which the glTF exporter makes +z. The game
reads `Grab` from the JSON. Prints JSON for src/levels/itemShapes.json, in the file's glTF frame (y up, front +z): the
item's convex hull (at most HULL points, the body it collides as), where `Grab` is (the joint's pivot) and `centre`,
where its weight is (it dangles with that straight under `Grab`). The source
is never saved.

  Blender -b <media/chicken/Megaphone/megaphone.blend> --python scripts/items.py -- Megaphone <out/megaphone.glb>
"""
import json, sys
import bmesh
import bpy
from mathutils import Vector

HULL = 40

ROOT, OUT = sys.argv[sys.argv.index("--") + 1:][:2]

root = bpy.data.objects[ROOT]
if "Grab" not in {o.name for o in root.children_recursive}:
    sys.exit(f"{ROOT} has no Grab empty under it: parent one where her beak should hold it")
bpy.ops.object.select_all(action="DESELECT")
for o in [root, *root.children_recursive]:
    o.hide_set(False)
    o.select_set(True)
bpy.ops.export_scene.gltf(filepath=OUT, export_format="GLB", use_selection=True, export_apply=True, export_yup=True, export_animations=False)
gltf = lambda v: [round(v.x, 4), round(v.z, 4), round(-v.y, 4)]  # Blender z up, -y front -> glTF y up, +z front
to_root = root.matrix_world.inverted()
points = [to_root @ o.matrix_world @ Vector(v.co) for o in root.children_recursive if o.type == "MESH" for v in o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh().vertices]
bm = bmesh.new()
for p in points:
    bm.verts.new(p)
hull = bmesh.ops.convex_hull(bm, input=bm.verts)
kept = [v.co.copy() for v in hull["geom"] if isinstance(v, bmesh.types.BMVert)]
# Too many: keep the extremes along a spread of directions.
if len(kept) > HULL:
    dirs = [Vector((x, y, z)).normalized() for x in (-1, 0, 1) for y in (-1, 0, 1) for z in (-1, 0, 1) if (x, y, z) != (0, 0, 0)]
    picked = {max(range(len(kept)), key=lambda i: kept[i].dot(d)) for d in dirs}
    i = 0
    while len(picked) < HULL and i < len(kept):
        picked.add(i)
        i += max(1, len(kept) // HULL)
    kept = [kept[i] for i in sorted(picked)]
# Where its weight is (the kept hull, a solid of even density, as Rapier weighs it): what hangs straight under `Grab`.
solid = bmesh.new()
for p in kept:
    solid.verts.new(p)
bmesh.ops.convex_hull(solid, input=solid.verts)
bmesh.ops.triangulate(solid, faces=solid.faces)
ref = sum(kept, Vector()) / len(kept)
volume, moment = 0.0, Vector()
for f in solid.faces:
    a, b, c = (v.co for v in f.verts)
    v = (a - ref).dot((b - ref).cross(c - ref)) / 6
    volume += v
    moment += v * (ref + a + b + c) / 4
centre = moment / volume
grab = to_root @ next(o for o in root.children_recursive if o.name == "Grab").matrix_world.translation
print(f"wrote {OUT}", file=sys.stderr)
print(json.dumps({ROOT.lower(): {"hull": [gltf(p) for p in kept], "grab": gltf(grab), "centre": gltf(centre)}}))
