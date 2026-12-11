/** Tier colours, low to high: original colours, warm as you climb. */
export const TIER_COLORS = ["#3d5a80", "#4f8a8b", "#7fb069", "#e6aa68", "#ca3c25"];
/** Side walls are this much darker than the top of their tier, so tiers read clearly. */
const WALL_SHADE = 0.55;

const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255) as [number, number, number];

/**
 * RGBA per vertex of the terrain mesh (dec-qna9g6a): its tier's colour. Walls are darker the
 * further down they go; the top surface, lips included, is one even colour (a gradient down the
 * lips blended unevenly across its triangles and showed as smudges).
 */
export function terrainColors(tiers: readonly number[], positions: ArrayLike<number>, walls: ReadonlySet<number>): number[] {
  const colors: number[] = [];
  tiers.forEach((tier, v) => {
    const [r, g, b] = rgb(TIER_COLORS[Math.min(tier, TIER_COLORS.length - 1)]!);
    const below = walls.has(v) ? Math.max(0, Math.min(1, tier - positions[v * 3 + 1]!)) : 0; // 0 at a wall's top, 1 a full tier down
    const shade = 1 - (1 - WALL_SHADE) * below;
    colors.push(r * shade, g * shade, b * shade, 1);
  });
  return colors;
}
