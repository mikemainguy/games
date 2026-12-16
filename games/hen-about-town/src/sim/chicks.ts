import type { Rng } from "@g/core";
import { BOUNDS, BOXES, PLACES, ROADS, type Vec3, distance2, groundAt, inYard, nearestSidewalk } from "./layout";
import { SETTINGS } from "../settings";

/** A chick joins her line when she comes this near, on its level. */
export const JOIN_RADIUS = SETTINGS.chicks.joinRadius;
/** Following, each chick keeps this far behind the one before, along her trail. */
export const SPACING = SETTINGS.chicks.spacing;
export const CHICK_SPEED = SETTINGS.chicks.speed;
/** Following, they hurry to keep up. */
export const CATCH_UP = SETTINGS.chicks.catchUp;
/** Her trail is sampled every this far. */
export const TRAIL_STEP = 0.2;
/** Left somewhere, a chick potters about near it (settings.ts `chicks.wander`). */
export const WANDER = SETTINGS.chicks.wander;
/** Now and then, a chick goes off exploring (settings.ts `chicks.trip`). */
export const TRIP = SETTINGS.chicks.trip;

/**
 * Rolling: knocked over by a vehicle, a ball till it lies still (chickBodies.ts). Home: in her yard (layout.ts YARD);
 * one that gets out is lost again, there.
 */
export type ChickState = "lost" | "following" | "scattered" | "rolling" | "home";

/**
 * A chick. Its body (chickBodies.ts) says where it is; these rules only say where it's going (`to`) and how fast
 * (`speed`): its body walks it there, and fences, the gate and she can stop it (pri-zwekg6t).
 */
export interface Chick {
  x: number;
  y: number;
  z: number;
  state: ChickState;
  /** Where it was left (where it was lost, where the line stopped, the sidewalk it ran to, its spot at home): it stays near. */
  left: Vec3;
  /** Where it's walking to, and how fast (m/s); none, it stands. */
  to?: Vec3;
  speed: number;
  /** Pottering about: ticks it rests before it picks another spot, and ticks it's been walking to this one. */
  rest: number;
  walked: number;
  /** Off exploring (iss-gnhjze4): wherever it gets to, or is stopped, it settles. */
  trip?: boolean;
  /** Rolling: how it's turned, a quaternion (x, y, z, w). */
  turn?: readonly [number, number, number, number];
}

export const createChicks = (spots: readonly Vec3[]): Chick[] => spots.map((s) => ({ ...s, state: "lost", left: { ...s }, speed: 0, rest: 0, walked: 0 }));

/** Home, each chick has its own spot in the yard, in a row by the coop door. */
export const homeSpot = (i: number): Vec3 => ({ x: PLACES.coop.x - 1.2 + i * 0.5, y: 0, z: PLACES.coop.z - 0.6 });

const nearRoad = (p: { z: number }, margin: number) => ROADS.some((r) => p.z > r.z0 - margin && p.z < r.z1 + margin);
/** Clear of everything but sidewalks, and inside the town: somewhere a chick can stand. */
const open = (x: number, z: number) =>
  x > BOUNDS.x0 + 0.5 && x < BOUNDS.x1 - 0.5 && z > BOUNDS.z0 + 0.5 && z < BOUNDS.z1 - 0.5 &&
  !BOXES.some((b) => b.kind !== "sidewalk" && x > b.x0 - 0.3 && x < b.x1 + 0.3 && z > b.z0 - 0.3 && z < b.z1 + 0.3);
/** Open and off the road. */
const clear = (x: number, z: number) => !nearRoad({ z }, 0.8) && open(x, z);
/** Does the way from `a` to `b` cross (or go into) a road? */
export const crossesRoad = (a: { z: number }, b: { z: number }) => ROADS.some((r) => Math.min(a.z, b.z) < r.z1 && Math.max(a.z, b.z) > r.z0);

/**
 * Where a trip goes: a spot `TRIP.distance` away any way at all (her yard's fence or no: if it's in the way, it stops
 * the chick), open and off the road, crossing a road only `TRIP.cross` of the times one's in the way. None if no spot
 * turns up.
 */
export function tripSpot(rng: Rng, from: Vec3): Vec3 | undefined {
  for (let tries = 0; tries < 8; tries++) {
    const [angle, d] = [rng.range(0, Math.PI * 2), rng.range(TRIP.distance[0], TRIP.distance[1])];
    const [x, z] = [from.x + Math.sin(angle) * d, from.z + Math.cos(angle) * d];
    if (!clear(x, z) || (crossesRoad(from, { z }) && rng.next() >= TRIP.cross)) continue;
    return { x, y: groundAt(x, z), z };
  }
  return undefined;
}

/** A spot to potter to: within `radius` of `left`, clear, and on the same side of her yard's fence; or `left` itself. */
export function wanderSpot(rng: Rng, left: Vec3, radius: number): Vec3 {
  const home = inYard(left);
  for (let tries = 0; tries < 8; tries++) {
    const [angle, r] = [rng.range(0, Math.PI * 2), radius * Math.sqrt(rng.next())];
    const [x, z] = [left.x + Math.sin(angle) * r, left.z + Math.cos(angle) * r];
    if (clear(x, z) && inYard({ x, z }) === home) return { x, y: groundAt(x, z), z };
  }
  return { ...left };
}

/**
 * Left somewhere: back to it if it's strayed far, else to a spot near it now and then, resting between. Now and then,
 * after a rest, it goes off exploring instead (`TRIP.chance`); wherever that gets it to, or something stops it (a
 * fence, the shut gate, a wall), is where it's left now. So trip by trip, a chick can get anywhere (iss-gnhjze4).
 */
function potter(c: Chick, rng: Rng | undefined, hurry: number): void {
  if (c.trip) {
    if (c.to && distance2(c, c.to) > 0.3 && ++c.walked < TRIP.giveUpSeconds * 60) return; // on its way
    const road = ROADS.some((r) => c.z > r.z0 && c.z < r.z1);
    leave(c, road ? nearestSidewalk(c) : c); // settled here; never in the road (it heads for the sidewalk)
    return;
  }
  if (distance2(c, c.left) > WANDER.radius + 0.5) {
    [c.to, c.speed, c.rest] = [c.left, hurry, 0];
    return;
  }
  if (c.to && distance2(c, c.to) > 0.12 && ++c.walked < WANDER.giveUpTicks) return; // on its way
  if (c.to) [c.to, c.walked, c.rest] = [undefined, 0, rng ? Math.round(rng.range(WANDER.rest[0], WANDER.rest[1]) * 60) : 0];
  if (!rng || c.rest-- > 0) return;
  const trip = rng.next() < TRIP.chance ? tripSpot(rng, c) : undefined;
  if (trip) [c.to, c.speed, c.trip] = [trip, TRIP.speed, true];
  else [c.to, c.speed] = [wanderSpot(rng, c.left, WANDER.radius), WANDER.speed];
}

/** Left here: it stays near. */
function leave(c: Chick, at: Vec3): void {
  [c.left, c.to, c.walked, c.rest, c.trip] = [{ ...at }, undefined, 0, 0, false];
}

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

export type ChickEvent = { type: "joined" | "home" | "strayed"; chick: number };

/**
 * One tick of the chicks' rules: where each is going. Lost ones join her (only while she's on her feet: `grounded`);
 * followers walk her trail, and are home once they're in her yard; one that gets out of it is lost again. Left
 * anywhere, a chick potters about near where it was left (`rng`; without it, they stand). A rolling one is the
 * physics' till it stops.
 */
export function chickStep(chicks: Chick[], feet: Vec3, trail: readonly Vec3[], _dt: number, grounded = true, rng?: Rng): ChickEvent[] {
  const events: ChickEvent[] = [];
  let slot = 0;
  chicks.forEach((c, i) => {
    if (c.state === "rolling") return;
    if (c.state === "home") {
      if (inYard(c)) return potter(c, rng, WANDER.back);
      c.state = "lost"; // out of the yard: lost again, here
      leave(c, c);
      events.push({ type: "strayed", chick: i });
    }
    if (c.state === "following") {
      if (inYard(c)) {
        c.state = "home";
        leave(c, homeSpot(i));
        events.push({ type: "home", chick: i });
        return;
      }
      [c.to, c.speed] = [alongTrail(trail, feet, ++slot * SPACING), CATCH_UP];
      return;
    }
    potter(c, rng, c.state === "scattered" ? CHICK_SPEED : WANDER.back);
    if (grounded && distance2(c, feet) < JOIN_RADIUS && Math.abs(c.y - feet.y) < 0.8) {
      [c.state, c.trip] = ["following", false];
      [c.to, c.speed] = [alongTrail(trail, feet, ++slot * SPACING), CATCH_UP];
      events.push({ type: "joined", chick: i });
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
    leave(c, { ...s, x: s.x + (i - 1) * 0.6 });
    [c.to, c.speed] = [c.left, CHICK_SPEED];
  });
}

const onRoad = (p: Vec3) => ROADS.some((r) => p.z > r.z0 && p.z < r.z1);

/** She's flapped: the line stops. Followers wait where they are for her to come back, or run off the road first. */
export function strand(chicks: Chick[]): void {
  chicks.forEach((c, i) => {
    if (c.state !== "following") return;
    if (onRoad(c)) scatter(chicks, i);
    else {
      c.state = "lost";
      leave(c, c); // it waits here for her to come back
    }
  });
}

export const chicksHome = (chicks: readonly Chick[]) => chicks.every((c) => c.state === "home");
