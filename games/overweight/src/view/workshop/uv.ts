import { type Mesh, VertexBuffer } from "@babylonjs/core";

/**
 * Re-maps a box's UVs to metres, so a texture tiles at the same size on a 10 m wall as on a 1 m step, and lines up
 * across neighbouring pieces (the back wall in pieces round a doorway). Each face is projected along its normal:
 * walls get (along, up), floors and tops (x, z). `offset` is the mesh's place in the room, added to its own
 * vertices; `tile` is metres per texture repeat.
 */
export function metreUvs(mesh: Mesh, tile = 1, offset = mesh.position): void {
  const positions = mesh.getVerticesData(VertexBuffer.PositionKind);
  const normals = mesh.getVerticesData(VertexBuffer.NormalKind);
  if (!positions || !normals) return;
  const uvs = new Float32Array((positions.length / 3) * 2);
  for (let i = 0; i < positions.length / 3; i++) {
    const [x, y, z] = [positions[i * 3]! + offset.x, positions[i * 3 + 1]! + offset.y, positions[i * 3 + 2]! + offset.z];
    const [nx, ny, nz] = [Math.abs(normals[i * 3]!), Math.abs(normals[i * 3 + 1]!), Math.abs(normals[i * 3 + 2]!)];
    const [u, v] = nx >= ny && nx >= nz ? [z, y] : ny >= nz ? [x, z] : [x, y];
    uvs[i * 2] = u / tile;
    uvs[i * 2 + 1] = v / tile;
  }
  mesh.setVerticesData(VertexBuffer.UVKind, uvs);
}
