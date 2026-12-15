import { PLACES, ROADS, type Vec3, distance2, groundAt, nearestSidewalk } from "./layout";
import { SETTINGS } from "../settings";

/** A chick joins her line when she comes this near, on its level. */
export const JOIN_RADIUS = SETTINGS.chicks.joinRadius;
/** Following, each chick keeps this far behind the one before, along her trail. */
export const SPACING = SETTINGS.chicks.spacing;
/** At the coop door, the line goes in: home. */
export const HOME_RADIUS = SETTINGS.chicks.homeRadius;
export const CHICK_SPEED = SETTINGS.chicks.speed;
/** Following, they hurry to keep up. */
export const CATCH_UP = SETTINGS.chicks.catchUp;
/** Her trail is sampled every this far. */
export const TRAIL_STEP = 0.2;

/** Rolling: knocked over by a vehicle, a ball till it lies still (chickRolls.ts). */
export type ChickState = "lost" | "following" | "scattered" | "rolling" | "home";

export interface Chick {
  x: number;
  y: number;
  z: number;
  state: ChickState;
  /** Scattered: the sidewalk it's running to. */
  to?: Vec3;
  /** Rolling: how it's turned, a quaternion (x, y, z, w). */
  turn?: readonly [number, number, number, number];
}

export const createChicks = (spots: readonly Vec3[]): Chick[] => spots.map((s) => ({ ...s, state: "lost" }));

/** Where she's been, newest first: following chicks walk it, hops and all. */
export function recordTrail(trail: Vec3[], feet: Vec3, keep: number): void {
  const last = trail[0];
  if (last && Math.hypot(feet.x - last.x, feet.y - last.y, feet.z - last.z) < TRAIL_STEP) return;
  trail.unshift({ ...feet });
  trail.length = Math.min(trail.length, keep);
}

/** The point `distance` back along her trail from `feet` (its end, if the trail's shorter). */
export function alongTrail(trail: readonly Vec3[], feet: Vec3, distance: number): Vec3 {
  let from = feet;
  let left = distance;
  for (const p of trail) {
    const d = Math.hypot(p.x - from.x, p.z - from.z);
    if (d >= left && d > 0) {
      const k = left / d;
      return { x: from.x + (p.x - from.x) * k, y: from.y + (p.y - from.y) * k, z: from.z + (p.z - from.z) * k };
    }
    left -= d;
    from = p;
  }
  return { ...from };
}

function moveTo(c: Chick, to: Vec3, speed: number, dt: number): boolean {
  const d = distance2(c, to);
  const k = d <= speed * dt ? 1 : (speed * dt) / d;
  c.x += (to.x - c.x) * k;
  c.z += (to.z - c.z) * k;
  return k === 1;
}

export type ChickEvent = { type: "joined" | "home"; chick: number };

/**
 * One tick for the chicks: lost ones join her (only while she's on her feet: `grounded`), followers walk her trail,
 * scattered ones run for the sidewalk, and at the coop the line goes home. A rolling one is the physics' till it stops.
 */
export function chickStep(chicks: Chick[], feet: Vec3, trail: readonly Vec3[], dt: number, grounded = true): ChickEvent[] {
  const events: ChickEvent[] = [];
  const atHome = distance2(feet, PLACES.coop) < HOME_RADIUS;
  let slot = 0;
  chicks.forEach((c, i) => {
    if (c.state === "home" || c.state === "rolling") return;
    if (c.state === "following") {
      if (atHome) {
        c.state = "home";
        events.push({ type: "home", chick: i });
        return;
      }
      const to = alongTrail(trail, feet, ++slot * SPACING);
      moveTo(c, to, CATCH_UP, dt);
      c.y = to.y;
      return;
    }
    if (c.state === "scattered" && c.to) {
      if (moveTo(c, c.to, CHICK_SPEED, dt)) c.to = undefined;
      c.y = groundAt(c.x, c.z, 0, c.y + 0.3);
    }
    if (grounded && distance2(c, feet) < JOIN_RADIUS && Math.abs(c.y - feet.y) < 0.8) {
      c.state = "following";
      c.to = undefined;
      events.push({ type: "joined", chick: i });
      slot++;
    }
  });
  return events;
}

/** A bump: followers (or one chick, hit itself) run for the nearest sidewalk, each a little apart. */
export function scatter(chicks: Chick[], only?: number): void {
  chicks.forEach((c, i) => {
    if (only !== undefined ? i !== only : c.state !== "following") return;
    const s = nearestSidewalk(c);
    c.state = "scattered";
    c.to = { ...s, x: s.x + (i - 1) * 0.6 };
  });
}

const onRoad = (p: Vec3) => ROADS.some((r) => p.z > r.z0 && p.z < r.z1);

/** She's flapped: the line stops. Followers wait where they are for her to come back, or run off the road first. */
export function strand(chicks: Chick[]): void {
  chicks.forEach((c, i) => {
    if (c.state !== "following") return;
    if (onRoad(c)) scatter(chicks, i);
    else c.state = "lost";
  });
}

export const chicksHome = (chicks: readonly Chick[]) => chicks.every((c) => c.state === "home");
