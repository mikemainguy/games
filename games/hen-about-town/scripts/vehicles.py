"""Make the game's vehicle GLBs from the user's low-poly car pack exports.

The pack colours every part by pointing its UVs at one spot of a palette image
(color_*.jpg), which the exported GLBs lost. This puts the palette back, splits
the bodywork onto a `paint` material (and a truck's box onto `cargo`) for the
game to colour per vehicle, joins each vehicle into one mesh, and stands it
facing glTF +Z (Babylon's +z) on the origin, in metres. Its wheels come out as
their own objects, "wheel 0", "wheel 1"…, each pivoting on its axle, so the
game can roll them.

  Blender -b --python scripts/vehicles.py -- <media/chicken> <games/hen-about-town/assets>
"""
import sys, math
import bmesh, bpy, mathutils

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


def loose_parts(mesh):
    """Each connected piece of the mesh: its face indices and its bounds."""
    bm = bmesh.new()
    bm.from_mesh(mesh)
    bm.faces.ensure_lookup_table()
    seen, parts = set(), []
    for face in bm.faces:
        if face.index in seen:
            continue
        stack, faces = [face], []
        seen.add(face.index)
        while stack:
            f = stack.pop()
            faces.append(f.index)
            for e in f.edges:
                for g in e.link_faces:
                    if g.index not in seen:
                        seen.add(g.index)
                        stack.append(g)
        pts = [v.co.copy() for i in faces for v in bm.faces[i].verts]
        lo = mathutils.Vector([min(p[i] for p in pts) for i in range(3)])
        hi = mathutils.Vector([max(p[i] for p in pts) for i in range(3)])
        parts.append((faces, lo, hi))
    bm.free()
    return parts


def split_wheels(car):
    """Splits off each wheel: its tyre (round pieces on the ground: sidewalls, or a whole tyre) marks its drum, and every
    piece inside that drum goes with it (rim, tread, hub); mudguards and axles stick out of it and stay."""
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
    owner = {}
    for faces, lo, hi in parts:
        for n, d in enumerate(drums.values()):
            m = 0.06
            if lo.x >= d["x0"] - m and hi.x <= d["x1"] + m and lo.y >= d["y"] - d["r"] - m and hi.y <= d["y"] + d["r"] + m and lo.z >= d["z"] - d["r"] - m and hi.z <= d["z"] + d["r"] + m:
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


def keep_only(mesh, keep):
    """Deletes the faces (by index) that `keep` rejects, and the vertices left over."""
    bm = bmesh.new()
    bm.from_mesh(mesh)
    bm.faces.ensure_lookup_table()
    bmesh.ops.delete(bm, geom=[f for f in bm.faces if not keep(f.index)], context="FACES")
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context="VERTS")
    bm.to_mesh(mesh)
    bm.free()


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
    size = hi - lo
    print(f"VEHICLE {out}: {size.x:.2f} wide, {size.y:.2f} long, {size.z:.2f} tall; faces {counts}; wheels {[(round(w.location.y, 2), round(w.location.z, 2), len(w.data.polygons)) for w in wheels]}")
    bpy.ops.export_scene.gltf(filepath=f"{OUT}/{out}", export_format="GLB", use_selection=False, export_apply=True)
