/**
 * Puddleford, slice 1 (SPEC.md, dec-9p1a1zy): the neighbourhood as plain data. x is east, z north, metres.
 * The sim builds its static bodies from these boxes and the view dresses the same boxes, so looks and physics match.
 */
import { type Building, LEVEL, type Spot, type Tree, footprint } from "../levels";
import { BUILDING_KINDS, type BuildingKind } from "../levels/buildingKinds";

export interface Vec2 {
  x: number;
  z: number;
}

export interface Vec3 extends Vec2 {
  y: number;
}

export type BoxKind = "sidewalk" | "fence" | "wall" | "hedge" | "building" | "coop" | "pond" | "bound";

/** A static box: what Mabel stands on or walks into. */
export interface Box {
  name: string;
  kind: BoxKind;
  x0: number;
  x1: number;
  y0: number;
  y1: number;
  z0: number;
  z1: number;
  /** A building from the western pack (a level's `buildings`): its model, turned to face this way (radians). */
  model?: { kind: BuildingKind; yaw: number };
}

/** A road: its lanes run along x, past the edges of the neighbourhood into the fog. */
export interface Road {
  name: string;
  z0: number;
  z1: number;
}

/** Where Mabel can go: the invisible walls stand just outside. */
export const BOUNDS = { x0: -60, x1: 60, z0: -42, z1: 58 } as const;
/** How far the roads run past the edges, either way: vehicles start and end out of sight. */
export const ROAD_END = 130;
export const CURB = 0.1;
/** Roofs on the houses and coop: pitched, the ridge along x, this high per metre of depth, overhanging the walls this much. */
export const ROOF = { pitch: 0.42, eave: 0.35 } as const;

export const MILL_ROAD: Road = { name: "Mill Road", z0: -3.5, z1: 3.5 };
export const ELM_LANE: Road = { name: "Elm Lane", z0: 30, z1: 36 };
export const ROADS = [MILL_ROAD, ELM_LANE];
/** Mill Road's crosswalk, between these x. Cars stop with their fronts at the stop lines, 2 m short of it. */
export const CROSSWALK = { x0: -2, x1: 2 } as const;
export const STOP_GAP = 2;

/**
 * Her yard: a low picket fence all the way round the coop (dec-249rwh8), with a gate in its north side, in front of the coop
 * door. The gate (gate.ts) hangs from its west post and swings only inward. A chick is home while it's in the yard.
 */
export const YARD = { x0: -15, x1: -5, z0: -29.5, z1: -19, height: 0.6, gate: { x0: -10.75, x1: -9.25 } } as const;
/** Is `p` inside her yard's fence? */
export const inYard = (p: Vec2) => p.x > YARD.x0 && p.x < YARD.x1 && p.z > YARD.z0 && p.z < YARD.z1;

const box = (name: string, kind: BoxKind, x0: number, x1: number, z0: number, z1: number, y1: number, y0 = 0): Box => ({ name, kind, x0, x1, y0, y1, z0, z1 });
const W = BOUNDS.x1 + 6;

/** Sidewalks along both sides of each road, a curb high. */
const sidewalks = ROADS.flatMap((r) => [box(`${r.name} south walk`, "sidewalk", -W, W, r.z0 - 1.8, r.z0, CURB), box(`${r.name} north walk`, "sidewalk", -W, W, r.z1, r.z1 + 1.8, CURB)]);

/** A building of the day's level: its footprint, turned to face its way, as tall as it is. */
export function buildingBox({ name, kind, at, facing = 180 }: Building): Box {
  const f = footprint({ name, kind, at, facing });
  return { ...box(name, "building", f.x0, f.x1, f.z0, f.z1, BUILDING_KINDS[kind].h), model: { kind, yaw: (facing * Math.PI) / 180 } };
}

export const BOXES: Box[] = [
  ...sidewalks,
  // The farm edge: a low fence along the field, with a gate gap by the crosswalk; the coop.
  box("farm fence west", "fence", -BOUNDS.x1, -2.5, -7.1, -6.9, 0.8),
  box("farm fence east", "fence", 2.5, BOUNDS.x1, -7.1, -6.9, 0.8),
  box("coop", "coop", -12.5, -7.5, -27, -23, 2.6),
  ...yardFence(),
  // The suburb block between the roads.
  box("Barnaby's fence west", "fence", -27, -22, 7.9, 8.1, 0.6),
  box("Barnaby's fence east", "fence", -18, -13, 7.9, 8.1, 0.6),
  box("hedge", "hedge", 9, 14, 9, 10.2, 1),
  box("garden wall", "wall", -36, -30, 10, 10.4, 0.5),
  // North of Elm Lane: Gertrude's pond and garden, more houses.
  box("pond", "pond", 18, 26, 44, 52, 0.35),
  box("garden hedge", "hedge", 8, 13, 40, 41, 0.9),
  // The day's buildings (src/levels/).
  ...LEVEL.buildings.map(buildingBox),
  // The edges.
  box("bound west", "bound", BOUNDS.x0 - 1, BOUNDS.x0, BOUNDS.z0, BOUNDS.z1, 4),
  box("bound east", "bound", BOUNDS.x1, BOUNDS.x1 + 1, BOUNDS.z0, BOUNDS.z1, 4),
  box("bound south", "bound", BOUNDS.x0, BOUNDS.x1, BOUNDS.z0 - 1, BOUNDS.z0, 4),
  box("bound north", "bound", BOUNDS.x0, BOUNDS.x1, BOUNDS.z1, BOUNDS.z1 + 1, 4),
];

/** The yard's fence: its four sides, the north one either side of the gate. */
function yardFence(): Box[] {
  const [{ x0, x1, z0, z1, height: h, gate }, t] = [YARD, 0.05];
  return [
    box("yard fence west", "fence", x0 - t, x0 + t, z0, z1, h),
    box("yard fence east", "fence", x1 - t, x1 + t, z0, z1, h),
    box("yard fence south", "fence", x0 - t, x1 + t, z0 - t, z0 + t, h),
    box("yard fence north west", "fence", x0 - t, gate.x0, z1 - t, z1 + t, h),
    box("yard fence north east", "fence", gate.x1, x1 + t, z1 - t, z1 + t, h),
  ];
}

/** The top of whatever is under (x, z), within `pad` of it, and no higher than `below` (so a wall beside her isn't her floor): 0 is the ground. */
export function groundAt(x: number, z: number, pad = 0, below = Infinity, boxes: readonly Box[] = BOXES): number {
  let top = 0;
  for (const b of boxes) {
    if (b.y1 > below || b.y1 <= top) continue;
    if (x >= b.x0 - pad && x <= b.x1 + pad && z >= b.z0 - pad && z <= b.z1 + pad) top = b.y1;
  }
  return top;
}

/** The nearest point on a sidewalk: where scattered chicks run to. */
export function nearestSidewalk(p: Vec2, boxes: readonly Box[] = BOXES): Vec3 {
  let best: Vec3 = { x: p.x, y: 0, z: p.z };
  let bestD = Infinity;
  for (const b of boxes) {
    if (b.kind !== "sidewalk") continue;
    const x = Math.max(Math.max(b.x0, BOUNDS.x0) + 1, Math.min(Math.min(b.x1, BOUNDS.x1) - 1, p.x));
    const z = Math.max(b.z0 + 0.3, Math.min(b.z1 - 0.3, p.z));
    const d = Math.hypot(x - p.x, z - p.z);
    if (d < bestD) [best, bestD] = [{ x, y: b.y1, z }, d];
  }
  return best;
}

export const distance2 = (a: Vec2, b: Vec2) => Math.hypot(a.x - b.x, a.z - b.z);

/** A level's spot, standing on whatever's there. */
const standing = (s: Spot): Vec3 => ({ x: s.x, y: groundAt(s.x, s.z), z: s.z });

/** Who's where today (src/levels/): Mabel's coop door (home), and each neighbour, by id. */
export const PLACES: Readonly<{ coop: Vec3 } & Record<string, Vec3>> = {
  coop: standing(LEVEL.coop),
  ...Object.fromEntries(LEVEL.characters.map((c) => [c.id, standing(c.at)])),
};
/** A place errands can go: "coop", or a neighbour's id. */
export type Place = string;
/** Where Mabel starts the day, and which way she faces (radians, 0 north). */
export const START: Vec3 = standing(LEVEL.start);
export const START_FACING = ((LEVEL.start.facing ?? 0) * Math.PI) / 180;
/** Where the lost chicks wait. */
export const CHICK_SPOTS: Vec3[] = LEVEL.chicks.map(standing);
/** The town's trees (the level's `trees`): the sim gives each trunk a body, the view grows the tree over it. */
export const TREES: readonly Tree[] = LEVEL.trees ?? [];
/** Where the day's feathers lie. */
export const FEATHER_SPOTS: readonly Vec3[] = (LEVEL.feathers ?? []).map(standing);
