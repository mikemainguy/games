"""Make the game's vehicle GLBs from the user's low-poly car pack exports.

The pack colours every part by pointing its UVs at one spot of a palette image
(color_*.jpg), which the exported GLBs lost. This puts the palette back, splits
the bodywork onto a `paint` material (and a truck's box onto `cargo`) for the
game to colour per vehicle, joins each vehicle into one mesh, and stands it
facing glTF +Z (Babylon's +z) on the origin, in metres.

  Blender -b --python scripts/vehicles.py -- <media/chicken> <games/hen-about-town/assets>
"""
import sys, math
import bpy, mathutils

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
    size = hi - lo
    print(f"VEHICLE {out}: {size.x:.2f} wide, {size.y:.2f} long, {size.z:.2f} tall; faces {counts}")
    bpy.ops.export_scene.gltf(filepath=f"{OUT}/{out}", export_format="GLB", use_selection=False, export_apply=True)
