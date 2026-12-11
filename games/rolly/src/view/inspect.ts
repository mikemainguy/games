/**
 * A developer view of the terrain mesh, cycled with M: as played, as wireframe (its triangle
 * edges), and with each vertex coloured by its normal (red east-west, green up, blue north-south),
 * so uneven shading can be traced to the triangles or the normals behind it.
 */
export const INSPECT_MODES = ["off", "wireframe", "normals"] as const;
export type InspectMode = (typeof INSPECT_MODES)[number];

export const isInspectKey = (key: string) => key.toLowerCase() === "m";

export function nextInspectMode(mode: InspectMode): InspectMode {
  return INSPECT_MODES[(INSPECT_MODES.indexOf(mode) + 1) % INSPECT_MODES.length]!;
}

/** RGBA per vertex from its normal: each axis from [-1, 1] to [0, 1]. A smooth surface is a smooth gradient. */
export function normalColors(normals: ArrayLike<number>): number[] {
  const colors: number[] = [];
  for (let v = 0; v < normals.length; v += 3) colors.push((normals[v]! + 1) / 2, (normals[v + 1]! + 1) / 2, (normals[v + 2]! + 1) / 2, 1);
  return colors;
}
