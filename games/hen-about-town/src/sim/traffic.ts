import type { Rng } from "@g/core";
import { CROSSWALK, ELM_LANE, MILL_ROAD, ROAD_END, STOP_GAP, type Vec3 } from "./layout";
import type { Light } from "./signal";

/** A car can be flapped over; a truck or a tractor can't, and a tractor holds everyone up. Sized like the user's models (scripts/vehicles.py). */
export const KINDS = {
  car: { length: 4.6, width: 1.9, height: 1.5, speed: 1 },
  truck: { length: 9, width: 2.5, height: 3.4, speed: 0.78 },
  tractor: { length: 4.4, width: 2.5, height: 3, speed: 0.4 },
} as const;
export type Kind = keyof typeof KINDS;

export interface Lane {
  name: string;
  /** The lane's centre line. */
  z: number;
  /** +1 drives east, -1 west. */
  dir: 1 | -1;
  /** Speed limit, m/s. */
  limit: number;
  /** Seconds between vehicles, at least and at most. */
  gap: [number, number];
  /** How many vehicles are trucks, and how many tractors; the rest are cars. */
  trucks: number;
  tractors: number;
  /** Mill Road's lanes stop for the signal, with their fronts here (in travel distance, see `travel`). */
  stopAt?: number;
}

const half = (r: { z0: number; z1: number }) => (r.z1 - r.z0) / 4;
/** The slice's four lanes: Mill Road busy and signalled, Elm Lane quiet. Traffic keeps right: eastbound in the south lane. */
export const LANES: Lane[] = [
  { name: "Mill Road east", z: MILL_ROAD.z0 + half(MILL_ROAD), dir: 1, limit: 11, gap: [2.5, 7], trucks: 0.15, tractors: 0.08, stopAt: CROSSWALK.x0 - STOP_GAP },
  { name: "Mill Road west", z: MILL_ROAD.z1 - half(MILL_ROAD), dir: -1, limit: 11, gap: [2.5, 7], trucks: 0.15, tractors: 0.08, stopAt: -(CROSSWALK.x1 + STOP_GAP) },
  { name: "Elm Lane east", z: ELM_LANE.z0 + half(ELM_LANE), dir: 1, limit: 7, gap: [7, 16], trucks: 0, tractors: 0.15 },
  { name: "Elm Lane west", z: ELM_LANE.z1 - half(ELM_LANE), dir: -1, limit: 7, gap: [7, 16], trucks: 0, tractors: 0.15 },
];

/** Brakes for a light or the car ahead (m/s²), hard for a hen in the road, and pulls away gently. */
export const BRAKE = 4;
export const HARD_BRAKE = 8;
export const ACCEL = 2.5;
/** How far ahead a driver sees a hen in the lane (m), and the space kept to the car ahead. */
export const SIGHT = 20;
export const KEEP = 2;
/** Most drivers notice a hen in the road; this many do (SPEC.md). */
export const ATTENTIVE = 0.75;

export interface Vehicle {
  id: number;
  lane: number;
  kind: Kind;
  /** Travel distance of its centre along its lane: `dir * x`. */
  t: number;
  /** Speed, m/s. */
  v: number;
  /** Whether this driver notices hens and chicks in the road. */
  attentive: boolean;
  /** Honked at what's in the road already: once per sighting. */
  honked: boolean;
  /** A paint colour, for the view: an index into its palette. */
  paint: number;
}

export const xOf = (v: Vehicle, lanes = LANES) => lanes[v.lane]!.dir * v.t;
export const front = (v: Vehicle) => v.t + KINDS[v.kind].length / 2;
export const rear = (v: Vehicle) => v.t - KINDS[v.kind].length / 2;
/** The fastest a vehicle may go to stop within `room` metres at `decel`. */
export const stopSpeed = (room: number, decel: number) => Math.sqrt(2 * decel * Math.max(0, room));

/** Whether a vehicle can still stop at a line `room` metres ahead, braking normally. */
export const canStop = (v: number, room: number) => v * v <= 2 * BRAKE * room;

/** Should it stop for the signal? Red, unless it's too late to stop; yellow, only if it can stop gently. */
export function stopsForLight(light: Light, v: number, room: number): boolean {
  if (light === "green" || room < -0.5) return false;
  return light === "red" ? v * v <= 2 * HARD_BRAKE * Math.max(0, room) : canStop(v, room);
}

/** The road ahead of a vehicle: something within SIGHT, in its lane and low enough to hit. */
export function obstacleAhead(v: Vehicle, things: readonly Vec3[], lanes = LANES): number | undefined {
  const lane = lanes[v.lane]!;
  const k = KINDS[v.kind];
  let nearest: number | undefined;
  for (const p of things) {
    if (Math.abs(p.z - lane.z) > k.width / 2 + 0.6 || p.y > k.height) continue;
    const d = lane.dir * p.x - front(v);
    if (d > -0.5 && d < SIGHT && (nearest === undefined || d < nearest)) nearest = d;
  }
  return nearest;
}

export interface Traffic {
  readonly vehicles: readonly Vehicle[];
  /** One tick: drive, keeping distance, stopping for the light and (if they notice) for what's in the road. Returns the vehicles that honked. */
  step(tick: number, light: Light, inRoad: readonly Vec3[]): Vehicle[];
}

const DT = 1 / 60;

export function createTraffic(rng: Rng, lanes: Lane[] = LANES): Traffic {
  const vehicles: Vehicle[] = [];
  const next = lanes.map(() => 0);
  let ids = 0;

  const spawn = (tick: number, i: number) => {
    const lane = lanes[i]!;
    const last = vehicles.filter((v) => v.lane === i).reduce<Vehicle | undefined>((a, v) => (!a || v.t < a.t ? v : a), undefined);
    const roll = rng.next();
    const kind: Kind = roll < lane.trucks ? "truck" : roll < lane.trucks + lane.tractors ? "tractor" : "car";
    const t = -ROAD_END;
    if (last && rear(last) < t + KINDS[kind].length / 2 + KEEP + 4) return; // the road's backed up: try again next tick
    vehicles.push({ id: ids++, lane: i, kind, t, v: lane.limit * KINDS[kind].speed, attentive: rng.next() < ATTENTIVE, honked: false, paint: rng.int(0, 5) });
    next[i] = tick + Math.round(rng.range(lane.gap[0], lane.gap[1]) * 60);
  };

  return {
    vehicles,
    step(tick, light, inRoad) {
      const honks: Vehicle[] = [];
      lanes.forEach((_, i) => tick >= next[i]! && spawn(tick, i));
      for (const v of vehicles) {
        const lane = lanes[v.lane]!;
        let allowed = lane.limit * KINDS[v.kind].speed;
        let hard = false;
        const ahead = vehicles.filter((o) => o.lane === v.lane && o.t > v.t).reduce<Vehicle | undefined>((a, o) => (!a || o.t < a.t ? o : a), undefined);
        if (ahead) allowed = Math.min(allowed, stopSpeed(rear(ahead) - front(v) - KEEP, BRAKE));
        if (lane.stopAt !== undefined && stopsForLight(light, v.v, lane.stopAt - front(v))) allowed = Math.min(allowed, stopSpeed(lane.stopAt - front(v) - 0.2, BRAKE));
        const seen = v.attentive ? obstacleAhead(v, inRoad, lanes) : undefined;
        if (seen !== undefined) {
          allowed = Math.min(allowed, stopSpeed(seen - 1.5, HARD_BRAKE));
          hard = true;
          if (!v.honked) honks.push(v);
          v.honked = true;
        } else v.honked = false;
        const change = allowed - v.v;
        v.v = Math.max(0, v.v + Math.max(-(hard ? HARD_BRAKE * 1.5 : BRAKE * 1.5) * DT, Math.min(ACCEL * DT, change)));
        v.t += v.v * DT;
      }
      for (let i = vehicles.length - 1; i >= 0; i--) if (rear(vehicles[i]!) > ROAD_END) vehicles.splice(i, 1);
      return honks;
    },
  };
}
