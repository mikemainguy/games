import made from "./buildings.json";

/**
 * The western buildings (the user's pack, media/Western+architect.blend), as scripts/buildings.py made them: each
 * one's GLB is assets/building-<kind>.glb. In buildings.json, pasted from the script's output, not written by hand:
 * each one's footprint (w along x, d along z) and height in metres, its front facing north (+z) before a level
 * turns it, and its convex hull (x, y, z points), the shape it collides as (pri-zwekg6t).
 */
export interface BuildingShape {
  w: number;
  d: number;
  h: number;
  hull: readonly (readonly number[])[];
}

export type BuildingKind = keyof typeof made;
export const BUILDING_KINDS: Readonly<Record<BuildingKind, BuildingShape>> = made;
