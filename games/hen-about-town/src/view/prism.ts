import { Mesh, type Scene, VertexData } from "@babylonjs/core";

/**
 * A gable roof: a triangular prism `width` long (along x), `depth` across (z) and `height` to the ridge,
 * sitting on y = 0. Flat-shaded, each face its own vertices.
 */
export function createRoof(name: string, { width, depth, height }: { width: number; depth: number; height: number }, scene: Scene): Mesh {
  const [w, d, h] = [width / 2, depth / 2, height];
  // Corners: front-left, front-right at the eaves (z = -d), back ones (z = +d), and the ridge's two ends.
  const fl = [-w, 0, -d], fr = [w, 0, -d], bl = [-w, 0, d], br = [w, 0, d], rl = [-w, h, 0], rr = [w, h, 0];
  const faces = [
    [fl, rl, rr, fr], // the south slope
    [br, rr, rl, bl], // the north slope
    [fl, bl, rl], // the gable ends
    [fr, rr, br],
  ];
  const positions: number[] = [];
  const indices: number[] = [];
  for (const face of faces) {
    const base = positions.length / 3;
    positions.push(...face.flat());
    // Wound clockwise seen from outside: Babylon's front faces.
    indices.push(base, base + 2, base + 1);
    if (face.length === 4) indices.push(base, base + 3, base + 2);
  }
  const normals: number[] = [];
  VertexData.ComputeNormals(positions, indices, normals);
  const data = new VertexData();
  Object.assign(data, { positions, indices, normals });
  const mesh = new Mesh(name, scene);
  data.applyToMesh(mesh);
  return mesh;
}
