import { Color3, Mesh, MeshBuilder, type Scene, VertexBuffer, VertexData } from "@babylonjs/core";
import type { LoadKind } from "../../sim/loads";
import type { Painter } from "../dress";

/**
 * Shapes drawn over a load's unit box (its `look`, scaled to its size), so they follow it and grow or shrink with
 * it. Each is a child of the look and goes when it does. Where the shape replaces the box, the box is hidden; the
 * weight stencil (label.ts) stays on it, just outside a unit cube's faces.
 */
const GREY = new Color3(0.5, 0.5, 0.5);

const part = (mesh: Mesh, look: Mesh, material: string, paint: Painter) => {
  mesh.parent = look;
  mesh.material = paint(material, GREY);
  mesh.isPickable = false;
  return mesh;
};

/** A slatted crate: a plank box inside a frame of twelve battens along its edges. */
function crate(scene: Scene, look: Mesh, paint: Painter) {
  look.isVisible = false;
  part(MeshBuilder.CreateBox(`${look.name} planks`, { size: 0.94 }, scene), look, "crate", paint);
  const T = 0.11;
  const bars: Mesh[] = [];
  for (const axis of [0, 1, 2]) {
    for (const a of [-1, 1]) {
      for (const b of [-1, 1]) {
        const size = [T, T, T];
        size[axis] = 1;
        const bar = MeshBuilder.CreateBox("batten", { width: size[0], height: size[1], depth: size[2] }, scene);
        const at = [0, 0, 0];
        at[(axis + 1) % 3] = (a * (1 - T)) / 2;
        at[(axis + 2) % 3] = (b * (1 - T)) / 2;
        bar.position.set(at[0]!, at[1]!, at[2]!);
        bars.push(bar);
      }
    }
  }
  part(Mesh.MergeMeshes(bars, true)!, look, "crate frame", paint).name = `${look.name} frame`;
}

/** A present keeps its papered box, and gets a ribbon round both ways and a bow on top, towards the back. */
function present(scene: Scene, look: Mesh, paint: Painter) {
  const ribbon = look.material?.name.endsWith("wrap 2") ? "ribbon red" : "ribbon";
  const W = 0.14;
  part(MeshBuilder.CreateBox(`${look.name} ribbon`, { width: 1.006, height: 1.006, depth: W }, scene), look, ribbon, paint);
  part(MeshBuilder.CreateBox(`${look.name} ribbon`, { width: W, height: 1.006, depth: 1.006 }, scene), look, ribbon, paint);
  for (const side of [-1, 1]) {
    const loop = MeshBuilder.CreateTorus(`${look.name} bow`, { diameter: 0.26, thickness: 0.07, tessellation: 16 }, scene);
    loop.position.set(side * 0.12, 0.56, 0.28);
    loop.rotation.set(Math.PI / 2, 0, side * 0.5);
    loop.scaling.set(1, 1, 0.55);
    part(loop, look, ribbon, paint);
  }
}

/**
 * A pillow of a sack: a sphere pushed out towards the cube it fills (a superellipsoid, flat enough on the front
 * for its stencil), gathered at a neck on top and tied with twine.
 */
function sack(scene: Scene, look: Mesh, paint: Painter) {
  look.isVisible = false;
  const body = MeshBuilder.CreateSphere(`${look.name} sack`, { diameter: 1, segments: 12, updatable: true }, scene);
  const p = body.getVerticesData(VertexBuffer.PositionKind)!;
  for (let i = 0; i < p.length; i++) {
    const n = p[i]! * 2; // -1..1 on the sphere
    p[i] = Math.sign(n) * Math.pow(Math.abs(n), 0.45) * 0.49;
  }
  for (let i = 1; i < p.length; i += 3) p[i] = p[i]! * 0.92 - 0.03; // slumped a little
  const normals: number[] = [];
  VertexData.ComputeNormals(p, body.getIndices()!, normals);
  body.updateVerticesData(VertexBuffer.PositionKind, p);
  body.updateVerticesData(VertexBuffer.NormalKind, normals);
  part(body, look, "sack", paint);
  const neck = MeshBuilder.CreateCylinder(`${look.name} neck`, { diameterTop: 0.32, diameterBottom: 0.2, height: 0.22, tessellation: 10 }, scene);
  neck.position.y = 0.52;
  part(neck, look, "sack", paint);
  const tie = MeshBuilder.CreateTorus(`${look.name} tie`, { diameter: 0.22, thickness: 0.05, tessellation: 12 }, scene);
  tie.position.y = 0.48;
  part(tie, look, "twine", paint);
}

/** A round stick, along its length (x), instead of a square one. */
function stick(scene: Scene, look: Mesh, paint: Painter) {
  look.isVisible = false;
  const log = MeshBuilder.CreateCylinder(`${look.name} log`, { diameter: 1, height: 1, tessellation: 8 }, scene);
  log.rotation.z = Math.PI / 2;
  part(log, look, "wood", paint);
}

const SHAPES: Partial<Record<LoadKind, (scene: Scene, look: Mesh, paint: Painter) => void>> = { crate, present, sack, stick };

/** Gives a load its shape, if its kind has one; the rest keep their box or ball with the workshop's material. */
export function shapeLoad(scene: Scene, kind: LoadKind, look: Mesh, paint: Painter): void {
  SHAPES[kind]?.(scene, look, paint);
}
