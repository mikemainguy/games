"""Make the western buildings' GLBs (building-<kind>.glb) from the user's pack, and their sizes and hulls.

The source is media/Western+architect.blend/Westen building pack.blend (its textures relinked for Blender 5; the pack
is at about 1:4.5). Each building is baked at game scale, its footprint centred on the origin and its floor at 0, its
front (the sign) facing glTF +z, which the game turns by a level's `facing`. Textures shrink to TEXTURE px, as WebP. Prints
JSON: each kind's footprint (w along x, d along z), height and a convex hull of at most HULL points, for
src/levels/buildingKinds.ts. The source is never saved.

  Blender -b "<media/Western+architect.blend/Westen building pack.blend>" --python scripts/buildings.py -- <out dir>
"""
import json, os, sys
import bmesh
import bpy
from mathutils import Matrix

OUT = sys.argv[sys.argv.index("--") + 1]
SCALE = 4.5
TEXTURE = 1024
HULL = 40

# The pack's objects, by what the game calls them (their textures say what they are). Left out: the gallows
# (Cube.011), and loose boards and posts (Cube.010, Cube.013, Cylinder.000); the wagon (Cube.014) is a vehicle.
KINDS = {
    "church": "Cube", "store": "Cube.001", "hotel": "Cube.002", "bank": "Cube.003", "saloon": "Cube.004",
    "sheriff": "Cube.005", "blacksmith": "Cube.006", "barn": "Cube.007", "cabin": "Cube.008", "cottage": "Cube.009",
    "windmill": "Cube.012", "water-tower": "Cylinder",
}

# The pack's fronts face Blender -y; the glTF exporter makes that +z.
# Blender's upgrade of the pack left each material two outputs: a grey Diffuse one for Cycles, which the glTF
# exporter reads, and the textured one for EEVEE. Only the textured one stays, for every renderer.
for m in bpy.data.materials:
    nodes = m.node_tree.nodes
    for n in [n for n in nodes if n.type == "OUTPUT_MATERIAL" and not n.is_active_output] + [n for n in nodes if n.type == "BSDF_DIFFUSE"]:
        nodes.remove(n)
    for n in nodes:
        if n.type == "OUTPUT_MATERIAL":
            n.target = "ALL"
for img in bpy.data.images:
    if img.users and img.size[0] > TEXTURE:
        img.scale(TEXTURE, max(1, round(img.size[1] * TEXTURE / img.size[0])))


def hull(points):
    """At most HULL points of the convex hull: the footprint's corners on the ground, then each next the one furthest
    from those kept (farthest-point sampling), so the hull spreads over the whole shape."""
    bm = bmesh.new()
    for p in points:
        bm.verts.new(p)
    out = bmesh.ops.convex_hull(bm, input=bm.verts)
    pts = [tuple(v.co) for v in out["geom"] if isinstance(v, bmesh.types.BMVert)]
    bm.free()
    xs = [p[0] for p in points]; ys = [p[1] for p in points]
    kept = [(x, y, 0.0) for x in (min(xs), max(xs)) for y in (min(ys), max(ys))]
    far = lambda p: min((p[0] - k[0]) ** 2 + (p[1] - k[1]) ** 2 + (p[2] - k[2]) ** 2 for k in kept)
    while pts and len(kept) < HULL:
        best = max(pts, key=far)
        if far(best) < 1e-6:
            break
        kept.append(best)
        pts.remove(best)
    return kept


sizes = {}
for kind, name in KINDS.items():
    src = bpy.data.objects[name]
    ob = src.copy()
    ob.data = src.data.copy()
    bpy.context.scene.collection.objects.link(ob)
    ob.data.transform(src.matrix_world)  # bake where the pack put it
    ob.matrix_world = Matrix.Identity(4)
    xs = [v.co.x for v in ob.data.vertices]; ys = [v.co.y for v in ob.data.vertices]; zs = [v.co.z for v in ob.data.vertices]
    centre = ((min(xs) + max(xs)) / 2, (min(ys) + max(ys)) / 2, min(zs))
    ob.data.transform(Matrix.Scale(SCALE, 4) @ Matrix.Translation((-centre[0], -centre[1], -centre[2])))
    ob.data.update()
    vs = [v.co for v in ob.data.vertices]
    # glTF/game frame: x, up = Blender z, z = -Blender y.
    pts = hull([(v.x, v.y, v.z) for v in vs])
    sizes[kind] = {
        "w": round(max(v.x for v in vs) - min(v.x for v in vs), 2),
        "d": round(max(v.y for v in vs) - min(v.y for v in vs), 2),
        "h": round(max(v.z for v in vs), 2),
        "hull": [[round(p[0], 2), round(p[2], 2), round(-p[1], 2)] for p in pts],
    }
    for o in bpy.context.scene.objects:
        o.select_set(o == ob)
    bpy.context.view_layer.objects.active = ob
    ob.name = kind
    bpy.ops.export_scene.gltf(filepath=os.path.join(OUT, f"building-{kind}.glb"), use_selection=True, export_apply=True, export_image_format="WEBP", export_image_quality=80, export_animations=False, export_cameras=False, export_lights=False)
    bpy.data.objects.remove(ob)

print("BUILDINGS " + json.dumps(sizes))
