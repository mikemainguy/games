"""Mesh helpers for elf_build.py: tubes along a path, spheres and rings, each part skinned as it's made.

Every helper adds faces to a shared bmesh and records, for each new vertex, which bones may move it.
`skin()` then weights each vertex by how close it is to each of those bones (inverse distance to
the bone's segment, to the fourth power), so a joint bends smoothly between its two bones. A part
given one bone is rigid. A designer can repaint any of it: the weights are only a starting point.
"""
import math
import bmesh
from mathutils import Vector


class Builder:
    def __init__(self):
        self.bm = bmesh.new()
        self.owners = []  # (BMVert, [bone names])

    def _own(self, verts, bones, material):
        for v in verts:
            self.owners.append((v, bones))
        faces = {f for v in verts for f in v.link_faces}
        for f in faces:
            f.material_index = material
            f.smooth = True

    def tube(self, points, radii, bones, material, segments=12, cap=True):
        """Rings along `points`; radii are numbers or (across, depth) pairs. A radius of 0 ends in a point."""
        pts = [Vector(p) for p in points]
        rings, normal = [], None
        for i, p in enumerate(pts):
            ahead = pts[min(i + 1, len(pts) - 1)] - pts[max(i - 1, 0)]
            tangent = ahead.normalized()
            if normal is None:
                seed = Vector((1, 0, 0)) if abs(tangent.x) < 0.9 else Vector((0, 0, 1))
                normal = (seed - tangent * seed.dot(tangent)).normalized()
            else:  # parallel transport: no twist along the tube
                normal = (normal - tangent * normal.dot(tangent)).normalized()
            binormal = tangent.cross(normal)
            r = radii[i]
            rx, ry = (r, r) if isinstance(r, (int, float)) else r
            if rx == 0 and ry == 0:
                rings.append([self.bm.verts.new(p)])
                continue
            ring = []
            for s in range(segments):
                a = 2 * math.pi * s / segments
                ring.append(self.bm.verts.new(p + normal * math.cos(a) * rx - binormal * math.sin(a) * ry))
            rings.append(ring)
        for a, b in zip(rings, rings[1:]):
            if len(a) == 1 and len(b) == 1:
                continue
            if len(a) == 1 or len(b) == 1:
                tip, ring = (a[0], b) if len(a) == 1 else (b[0], a)
                for s in range(segments):
                    face = (tip, ring[s], ring[(s + 1) % segments])
                    self.bm.faces.new(face if len(a) == 1 else face[::-1])
                continue
            for s in range(segments):
                self.bm.faces.new((a[s], a[(s + 1) % segments], b[(s + 1) % segments], b[s]))
        if cap:
            for ring, flip in ((rings[0], True), (rings[-1], False)):
                if len(ring) > 1:
                    self.bm.faces.new(ring[::-1] if flip else ring)
        self._own([v for ring in rings for v in ring], bones, material)

    def sphere(self, centre, radius, bones, material, scale=(1, 1, 1), segments=12):
        out = bmesh.ops.create_uvsphere(self.bm, u_segments=segments, v_segments=segments // 2 + 2, radius=1)
        for v in out["verts"]:
            v.co = Vector(centre) + Vector((v.co.x * radius * scale[0], v.co.y * radius * scale[1], v.co.z * radius * scale[2]))
        self._own(out["verts"], bones, material)

    def box(self, centre, size, bones, material):
        out = bmesh.ops.create_cube(self.bm, size=1)
        for v in out["verts"]:
            v.co = Vector(centre) + Vector((v.co.x * size[0], v.co.y * size[1], v.co.z * size[2]))
        self._own(out["verts"], bones, material)
        for f in {f for v in out["verts"] for f in v.link_faces}:
            f.smooth = False

    def ring(self, centre, major, minor, bones, material, scale_y=1.0, segments=20, sides=8):
        """A torus lying flat (a brim, a belt, a scarf's loop), squashed front to back by `scale_y`."""
        grid = []
        for i in range(segments):
            a = 2 * math.pi * i / segments
            out = Vector((math.cos(a), math.sin(a) * scale_y, 0))
            row = []
            for j in range(sides):
                b = 2 * math.pi * j / sides
                p = Vector(centre) + out * (major + minor * math.cos(b)) + Vector((0, 0, minor * math.sin(b)))
                row.append(self.bm.verts.new(p))
            grid.append(row)
        for i in range(segments):
            for j in range(sides):
                a, b = grid[i], grid[(i + 1) % segments]
                self.bm.faces.new((a[j], b[j], b[(j + 1) % sides], a[(j + 1) % sides]))
        self._own([v for row in grid for v in row], bones, material)

    def finish(self, mesh, rig_bones):
        """Writes the mesh and returns {bone: [(vertex index, weight)]}."""
        bmesh.ops.recalc_face_normals(self.bm, faces=self.bm.faces)
        self.bm.verts.index_update()
        weights = {}
        for v, names in self.owners:
            for name, w in skin(v.co, names, rig_bones).items():
                weights.setdefault(name, []).append((v.index, w))
        self.bm.to_mesh(mesh)
        self.bm.free()
        return weights


def skin(co, names, rig_bones):
    if len(names) == 1:
        return {names[0]: 1.0}
    raw = {}
    for name in names:
        head, tail = rig_bones[name]
        d = segment_distance(co, head, tail)
        raw[name] = 1 / (d * d + 1e-4) ** 2
    total = sum(raw.values())
    kept = {n: w / total for n, w in raw.items() if w / total > 0.05}
    total = sum(kept.values())
    return {n: w / total for n, w in kept.items()}


def segment_distance(p, a, b):
    ab = b - a
    t = max(0.0, min(1.0, (p - a).dot(ab) / ab.length_squared))
    return (p - (a + ab * t)).length
