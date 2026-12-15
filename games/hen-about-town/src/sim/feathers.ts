import { SETTINGS } from "../settings";
import { BOUNDS, BOXES, type Box, ROADS, type Vec3, distance2, groundAt } from "./layout";
import { KINDS, LANES, type Vehicle, xOf } from "./traffic";

/**
 * Feathers (SPEC.md, Feathers; dec-yrvqgpd): one in her beak doubles how high her flaps take her, but fills it, so
 * she can't carry anything else. It's spent when she lands from a flight with it: it slips out and floats down; over
 * a roof, road or vehicle, it drifts on till it's over grass, where she can pick it up again. Pure rules.
 */
export const FEATHER = SETTINGS.feather;
const PICKUP_RADIUS = SETTINGS.errands.pickupRadius;
/** How far a roof rises over its walls (the view's pitched roofs): a feather rests on top, not in the tiles. */
const ROOF = 2.6;

export interface Feather {
  x: number;
  y: number;
  z: number;
  state: "lying" | "held" | "floating";
  /** Where it was put: it comes back here if it drifts out of town. */
  readonly home: Vec3;
  /** Which way it drifts, once it finds itself over something not grass; kept till it's down. */
  drift?: { x: number; z: number };
  /** Seconds till it can be picked up again, after she's spent it: else it'd land at her feet and be hers again. */
  wait: number;
}

export interface Feathers {
  readonly list: Feather[];
  /** The one in her beak, by index. */
  held: number | undefined;
  /** She's flapped with it, and been off the ground since: it goes when she lands. */
  flown: boolean;
  aloft: boolean;
}

export const createFeathers = (spots: readonly Vec3[]): Feathers => ({
  list: spots.map((s) => ({ ...s, state: "lying", home: { ...s }, wait: 0 })),
  held: undefined,
  flown: false,
  aloft: false,
});

/** A flap's rising speed, times this: with the feather, twice the height (height goes as speed squared). */
export function featherLift(f: Feathers): number {
  if (f.held === undefined) return 1;
  f.flown = true;
  return Math.sqrt(FEATHER.lift);
}

type Patch = { x0: number; x1: number; z0: number; z1: number; top: number };

/** What's under (x, z) that isn't grass: a box (its top; a house's roof), a road, a vehicle on it. Grass: nothing. */
export function notGrass(x: number, z: number, vehicles: readonly Vehicle[], boxes: readonly Box[] = BOXES): Patch | undefined {
  const inside = (p: { x0: number; x1: number; z0: number; z1: number }) => x >= p.x0 && x <= p.x1 && z >= p.z0 && z <= p.z1;
  for (const v of vehicles) {
    const k = KINDS[v.kind];
    const [cx, cz] = [xOf(v), LANES[v.lane]!.z];
    const p = { x0: cx - k.length / 2, x1: cx + k.length / 2, z0: cz - k.width / 2, z1: cz + k.width / 2, top: k.height };
    if (inside(p)) return p;
  }
  const box = boxes.find(inside);
  if (box) return { ...box, top: box.y1 + (box.kind === "house" || box.kind === "coop" ? ROOF : 0) };
  const road = ROADS.find((r) => z >= r.z0 && z <= r.z1);
  return road && { x0: -Infinity, x1: Infinity, z0: road.z0, z1: road.z1, top: 0 };
}

/** Out of the patch the shortest way. */
function away(p: Patch, x: number, z: number): { x: number; z: number } {
  const ways = [
    { d: x - p.x0, x: -1, z: 0 },
    { d: p.x1 - x, x: 1, z: 0 },
    { d: z - p.z0, x: 0, z: -1 },
    { d: p.z1 - z, x: 0, z: 1 },
  ];
  return ways.reduce((a, b) => (b.d < a.d ? b : a));
}

/** One tick of a floating feather: down slowly; over anything but grass, it stays above it and drifts off. */
function float(f: Feather, vehicles: readonly Vehicle[], dt: number) {
  const under = notGrass(f.x, f.z, vehicles);
  if (under) f.drift ??= away(under, f.x, f.z);
  const floor = under ? under.top + FEATHER.clearance : groundAt(f.x, f.z);
  f.y = Math.max(floor, f.y - FEATHER.fall * dt);
  if (under && f.drift) {
    f.x += f.drift.x * FEATHER.drift * dt;
    f.z += f.drift.z * FEATHER.drift * dt;
  } else if (f.y <= floor) {
    f.state = "lying";
    f.drift = undefined;
  }
  if (f.x < BOUNDS.x0 || f.x > BOUNDS.x1 || f.z < BOUNDS.z0 || f.z > BOUNDS.z1) Object.assign(f, f.home, { state: "lying", drift: undefined });
}

export type FeatherEvent = "featherTaken" | "featherSpent";

/**
 * One tick: she lands from a flight with it, and it's spent (it slips out, a little above her); the floating ones
 * float; empty-beaked, she picks up one lying within reach.
 */
export function featherStep(f: Feathers, feet: Vec3, grounded: boolean, beakFull: boolean, vehicles: readonly Vehicle[], dt: number): FeatherEvent | undefined {
  let event: FeatherEvent | undefined;
  if (f.held !== undefined) {
    if (f.flown && !grounded) f.aloft = true;
    if (f.aloft && grounded) {
      release(f, feet);
      event = "featherSpent";
    }
  }
  for (const feather of f.list) {
    if (feather.state === "floating") float(feather, vehicles, dt);
    feather.wait = Math.max(0, feather.wait - dt);
  }
  if (event || f.held !== undefined || beakFull) return event;
  const i = f.list.findIndex((it) => it.state === "lying" && it.wait === 0 && distance2(feet, it) < PICKUP_RADIUS && Math.abs(feet.y - it.y) < 0.8);
  if (i < 0) return undefined;
  f.list[i]!.state = "held";
  f.held = i;
  return "featherTaken";
}

/** It leaves her beak (spent, or knocked out by a bump) and floats down from just above her. */
export function release(f: Feathers, at: Vec3): void {
  if (f.held === undefined) return;
  Object.assign(f.list[f.held]!, { x: at.x, y: at.y + 0.5, z: at.z, state: "floating", drift: undefined, wait: FEATHER.wait });
  Object.assign(f, { held: undefined, flown: false, aloft: false });
}
