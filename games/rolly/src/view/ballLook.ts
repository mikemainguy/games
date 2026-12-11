/** The ball's base colour, and the colour of its patches. */
export const BALL_BASE = [0.96, 0.94, 0.88] as const;
export const BALL_PATCH = [0.55, 0.47, 0.38] as const;

// Fixed waves over the sphere (direction, frequency, phase): their sum makes soft, irregular patches.
const WAVES = [
  { d: [0.8, 0.6, 0], f: 4.1, p: 0.3 },
  { d: [0, 0.8, -0.6], f: 3.7, p: 1.7 },
  { d: [-0.6, 0, 0.8], f: 4.6, p: 2.9 },
  { d: [0.577, -0.577, 0.577], f: 5.3, p: 0.9 },
] as const;

const smoothstep = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** How much of the patch colour a point of the unit sphere takes, from 0 (base) to 1 (patch). Smooth, fixed, no randomness. */
export function patchAmount(x: number, y: number, z: number): number {
  const n = WAVES.reduce((sum, { d, f, p }) => sum + Math.sin(f * (d[0] * x + d[1] * y + d[2] * z) + p), 0) / WAVES.length;
  return smoothstep(-0.05, 0.2, n);
}

/**
 * RGBA per vertex of the ball: soft darker patches on a light ball, so its spin shows as it
 * rolls. Positions are the mesh's own (centred on the ball), so the pattern turns with it.
 */
export function ballColors(positions: ArrayLike<number>): number[] {
  const colors: number[] = [];
  for (let v = 0; v < positions.length; v += 3) {
    const [x, y, z] = [positions[v]!, positions[v + 1]!, positions[v + 2]!];
    const length = Math.hypot(x, y, z) || 1;
    const t = patchAmount(x / length, y / length, z / length);
    colors.push(...BALL_BASE.map((c, k) => c + (BALL_PATCH[k]! - c) * t), 1);
  }
  return colors;
}
