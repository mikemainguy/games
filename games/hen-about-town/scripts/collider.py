"""A vehicle's collision shell for vehicles.py: its body and wheels as one closed, simplified mesh.

The game turns it into a triangle-mesh body (src/sim/vehicleBodies.ts), so Mabel can land on a bonnet or a roof
and be stopped by a vehicle's side. A voxel remesh closes the low-poly pack's open, overlapping parts into one
shell; a decimate then brings that down to a few hundred triangles, few enough for cheap contacts and few seams
on flat roofs. It has no material or UVs, and the game never draws it.
"""
import bpy

VOXEL = 0.09  # metres: smaller than a bonnet's step, bigger than a door handle
TRIANGLES = 300


def make_collider(parts, name="collider"):
    """A new object `name`: the parts (objects in metres, unparented) merged into one simplified closed shell."""
    copies = []
    for p in parts:
        c = p.copy()
        c.data = p.data.copy()
        bpy.context.scene.collection.objects.link(c)
        copies.append(c)
    bpy.ops.object.select_all(action="DESELECT")
    for c in copies:
        c.select_set(True)
    bpy.context.view_layer.objects.active = copies[0]
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    bpy.ops.object.join()
    shell = bpy.context.view_layer.objects.active
    shell.name = shell.data.name = name
    shell.data.materials.clear()
    while shell.data.uv_layers:
        shell.data.uv_layers.remove(shell.data.uv_layers[0])
    remesh = shell.modifiers.new("remesh", "REMESH")
    remesh.mode, remesh.voxel_size = "VOXEL", VOXEL
    bpy.ops.object.modifier_apply(modifier=remesh.name)
    tri = shell.modifiers.new("tri", "TRIANGULATE")
    bpy.ops.object.modifier_apply(modifier=tri.name)
    decimate = shell.modifiers.new("decimate", "DECIMATE")
    decimate.ratio = min(1.0, TRIANGLES / max(1, len(shell.data.polygons)))
    bpy.ops.object.modifier_apply(modifier=decimate.name)
    tri = shell.modifiers.new("tri", "TRIANGULATE")
    bpy.ops.object.modifier_apply(modifier=tri.name)
    return shell
