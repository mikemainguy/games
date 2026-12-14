"""Make the game's vehicle GLBs from the user's low-poly car pack exports.

The pack colours every part by pointing its UVs at one spot of a palette image
(color_*.jpg), which the exported GLBs lost. This puts the palette back, splits
the bodywork onto a `paint` material (and a truck's box onto `cargo`) for the
game to colour per vehicle, joins each vehicle into one mesh, and stands it
facing glTF +Z (Babylon's +z) on the origin, in metres. Its wheels come out as
their own objects, "wheel 0", "wheel 1"…, each pivoting on its axle, so the
game can roll them. A "collider" object is the closed, simplified shell the
game's physics uses (scripts/collider.py); the game never draws it.

  Blender -b --python scripts/vehicles.py -- <media/chicken> <games/hen-about-town/assets>
"""
import os, sys, math
import bpy, mathutils

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from mesh_parts import keep_only, loose_parts, welded_parts  # noqa: E402
from collider import make_collider  # noqa: E402

SRC, OUT = sys.argv[sys.argv.index("--") + 1:][:2]
PALETTE = "color_256x256.jpg"
# file, output, which way its front points in Blender (-Y faces glTF +Z), and the palette spots that are paint or cargo
VEHICLES = [
    ("Car_01", "car-1.glb", "-Y", {(0.71875, 0.0625): "paint"}),
    ("Car_02", "car-2.glb", "-Y", {(0.46875, 0.46875): "paint"}),
    ("Truck_01", "truck.glb", "+X", {(0.8125, 0.09375): "paint", (0.40625, 0.46875): "cargo"}),
    ("Tractor_01", "tractor.glb", "-Y", {(0.78125, 0.125): "paint"}),
]
TURN = {"-Y": 0.0, "+X": -math.pi / 2}


def split_wheels(car):
    """Splits off each wheel: its tyre (round pieces on the ground: sidewalls, or a whole tyre) marks its drum, and every
    piece inside that drum goes with it (rim, tread, hub); mudguards and axles stick out of it and stay. A piece
    lying wholly outside the tyre stays too, though its box fits the drum's: a mudguard's curved edge sits in the
    box's corner above the tyre, and taken with the wheel it would spin round it in the body's paint (the tractor's
    did, and bits of trim on car-1 and the truck). Tread can reach past the sidewall that sizes the drum, but it's
    welded to the tyre, which starts near the hub: so a piece is judged by its nearest point together with
    everything it's welded to (welded_parts), within the drum's width."""
    parts = loose_parts(car.data)
    drums = {}
    for faces, lo, hi in parts:
        size = hi - lo
        if lo.z < 0.06 and size.z > 0.3 and size.x < 0.8 * size.z and abs(size.y - size.z) < 0.05 * size.z:
            key = (lo.x > 0, round((lo.y + hi.y) / 2, 1))
            d = drums.setdefault(key, {"x0": lo.x, "x1": hi.x, "y": (lo.y + hi.y) / 2, "z": (lo.z + hi.z) / 2, "r": size.z / 2})
            d["x0"], d["x1"], d["r"] = min(d["x0"], lo.x), max(d["x1"], hi.x), max(d["r"], size.z / 2)
    # A drum is as wide as the round pieces on its axle: some tyres' inner sidewall is smaller and misses the ground.
    for faces, lo, hi in parts:
        size, c = hi - lo, (lo + hi) / 2
        for d in drums.values():
            on_axle = abs(c.y - d["y"]) < 0.05 and abs(c.z - d["z"]) < 0.05 and (c.x > 0) == (d["x0"] > 0)
            if on_axle and abs(size.y - size.z) < 0.05 * size.z and size.z / 2 <= d["r"] + 0.05 and size.x < d["r"]:
                d["x0"], d["x1"] = min(d["x0"], lo.x), max(d["x1"], hi.x)
    verts = car.data.vertices
    polys = car.data.polygons
    welded = {i: k for k, (faces, _, _) in enumerate(welded_parts(car.data)) for i in faces}
    groups = {}
    for i, k in welded.items():
        groups.setdefault(k, []).append(i)

    def outside_tyre(faces, d, m):
        """Whether the piece, welded to what it touches, lies wholly outside the tyre within the drum's width."""
        near = [math.hypot(verts[v].co.y - d["y"], verts[v].co.z - d["z"])
                for i in groups[welded[faces[0]]] for v in polys[i].vertices if d["x0"] - m <= verts[v].co.x <= d["x1"] + m]
        return bool(near) and min(near) >= d["r"]

    owner = {}
    for faces, lo, hi in parts:
        for n, d in enumerate(drums.values()):
            m = 0.06
            in_box = lo.x >= d["x0"] - m and hi.x <= d["x1"] + m and lo.y >= d["y"] - d["r"] - m and hi.y <= d["y"] + d["r"] + m and lo.z >= d["z"] - d["r"] - m and hi.z <= d["z"] + d["r"] + m
            if in_box and not outside_tyre(faces, d, m):
                for i in faces:
                    owner[i] = n
                break
    wheels = []
    for n, d in enumerate(drums.values()):
        mesh = car.data.copy()
        keep_only(mesh, lambda i: owner.get(i) == n)
        axle = mathutils.Vector(((d["x0"] + d["x1"]) / 2, d["y"], d["z"]))
        mesh.transform(mathutils.Matrix.Translation(-axle))
        mesh.name = f"wheel {n}"
        wheel = bpy.data.objects.new(f"wheel {n}", mesh)
        bpy.context.scene.collection.objects.link(wheel)
        wheel.location = axle
        wheels.append(wheel)
    keep_only(car.data, lambda i: i not in owner)
    return wheels


def spot(uv, poly):
    u = sum(uv[l].uv[0] for l in poly.loop_indices) / poly.loop_total
    v = sum(uv[l].uv[1] for l in poly.loop_indices) / poly.loop_total
    return (round(u * 32) / 32, round(v * 32) / 32)


for src, out, front, painted in VEHICLES:
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=f"{SRC}/{src}.glb")
    meshes = [o for o in bpy.context.scene.objects if o.type == "MESH"]
    bpy.ops.object.select_all(action="DESELECT")
    for o in meshes:  # bake each part's place (and its parent's scale) into it, then join them
        o.select_set(True)
    bpy.context.view_layer.objects.active = meshes[0]
    bpy.ops.object.parent_clear(type="CLEAR_KEEP_TRANSFORM")
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    bpy.ops.object.join()
    car = bpy.context.view_layer.objects.active
    car.name = car.data.name = src

    palette = car.data.materials[0]
    palette.name = "palette"
    nt = palette.node_tree
    for n in [n for n in nt.nodes if n.type in ("TEX_IMAGE", "NORMAL_MAP")]:
        nt.nodes.remove(n)
    bsdf = next(n for n in nt.nodes if n.type == "BSDF_PRINCIPLED")
    tex = nt.nodes.new("ShaderNodeTexImage")
    tex.image = bpy.data.images.load(f"{SRC}/{PALETTE}")
    tex.interpolation = "Closest"
    nt.links.new(tex.outputs["Color"], bsdf.inputs["Base Color"])
    bsdf.inputs["Roughness"].default_value = 0.6
    slots = {}
    for name in sorted(set(painted.values())):
        m = bpy.data.materials.new(name)
        m.use_nodes = True
        car.data.materials.append(m)
        slots[name] = len(car.data.materials) - 1
    uv = car.data.uv_layers.active.data
    counts = {}
    for p in car.data.polygons:
        role = painted.get(spot(uv, p))
        if role:
            p.material_index = slots[role]
            counts[role] = counts.get(role, 0) + 1

    car.data.transform(mathutils.Matrix.Rotation(TURN[front], 4, "Z"))
    pts = [v.co for v in car.data.vertices]  # bound_box lags behind data transforms
    lo = mathutils.Vector([min(p[i] for p in pts) for i in range(3)])
    hi = mathutils.Vector([max(p[i] for p in pts) for i in range(3)])
    car.data.transform(mathutils.Matrix.Translation((-(lo.x + hi.x) / 2, -(lo.y + hi.y) / 2, -lo.z)))
    for o in list(bpy.context.scene.objects):
        if o is not car:
            bpy.data.objects.remove(o)
    car.data.update()
    car.data.update()
    wheels = split_wheels(car)
    shell = make_collider([car, *wheels])
    size = hi - lo
    print(f"VEHICLE {out}: {size.x:.2f} wide, {size.y:.2f} long, {size.z:.2f} tall; faces {counts}; wheels {[(round(w.location.y, 2), round(w.location.z, 2), len(w.data.polygons)) for w in wheels]}; collider {len(shell.data.polygons)} triangles")
    bpy.ops.export_scene.gltf(filepath=f"{OUT}/{out}", export_format="GLB", use_selection=False, export_apply=True)
