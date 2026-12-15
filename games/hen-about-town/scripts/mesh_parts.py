"""Mesh pieces for vehicles.py: finding a mesh's welded parts, and keeping only some of its faces."""
import bmesh, mathutils


def welded_parts(mesh, keep=lambda i: True):
    """Each piece of the mesh as it looks, faces joined where they share a vertex position (not just an edge):
    glTF splits vertices along UV seams, so a tyre's tread comes in loose from its sidewalls though it meets them.
    Only the faces (by index) that `keep` accepts."""
    polys = [p for p in mesh.polygons if keep(p.index)]
    parent = {p.index: p.index for p in polys}

    def find(i):
        while parent[i] != i:
            parent[i] = parent[parent[i]]
            i = parent[i]
        return i

    first = {}
    for poly in polys:
        for v in poly.vertices:
            at = tuple(round(c, 4) for c in mesh.vertices[v].co)
            if at in first:
                parent[find(poly.index)] = find(first[at])
            else:
                first[at] = poly.index
    groups = {}
    for poly in polys:
        groups.setdefault(find(poly.index), []).append(poly.index)
    parts = []
    for faces in groups.values():
        pts = [mesh.vertices[v].co for i in faces for v in mesh.polygons[i].vertices]
        lo = mathutils.Vector([min(p[i] for p in pts) for i in range(3)])
        hi = mathutils.Vector([max(p[i] for p in pts) for i in range(3)])
        parts.append((faces, lo, hi))
    return parts


def keep_only(mesh, keep):
    """Deletes the faces (by index) that `keep` rejects, and the vertices left over."""
    bm = bmesh.new()
    bm.from_mesh(mesh)
    bm.faces.ensure_lookup_table()
    bmesh.ops.delete(bm, geom=[f for f in bm.faces if not keep(f.index)], context="FACES")
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context="VERTS")
    bm.to_mesh(mesh)
    bm.free()
