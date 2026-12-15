import { MeshBuilder, PhysicsAggregate, PhysicsShapeType, type Scene } from "@babylonjs/core";
import type { Rng } from "@g/core";
import { COLLISION_GROUPS, type Puck, createPuck } from "@g/physics";
import { type Character, LEVEL } from "../levels";
import { SETTINGS } from "../settings";
import { BOXES, PLACES, ROADS, type Vec3, distance2 } from "./layout";

/**
 * Neighbours who wander (dec-pb7k43g; a level gives a character `wander`, a radius in metres): each is a physics
 * puck (@g/physics, as Mabel is with `?physics`) that strolls to a spot near home picked by the day's seed, pauses,
 * and picks another, pushing against the ground, so fences and walls stop it (pri-zwekg6t). It stands still while
 * she's near, so she can hand things over. Where it is, is its place in PLACES: errands, beacons and the HUD follow.
 */
export const WANDER = SETTINGS.wander;

export interface Wanderer {
  readonly id: string;
  /** Its place in PLACES, moved as it walks. */
  readonly at: Vec3;
  /** Which way it's walking (radians, 0 north), and whether it is. */
  heading: number;
  moving: boolean;
}

export interface Wanderers {
  readonly list: readonly Wanderer[];
  /** Before the physics step: each walks towards where it's going, or waits; or stands still, she's that near. */
  walk(feet: Vec3): void;
  /** After the physics step: each one's place follows its body. */
  observe(): void;
  dispose(): void;
}

/** Somewhere open to stroll to: not in a house, a fence, the pond, or on a road. */
const open = (x: number, z: number) =>
  !BOXES.some((b) => b.kind !== "sidewalk" && x > b.x0 - 0.6 && x < b.x1 + 0.6 && z > b.z0 - 0.6 && z < b.z1 + 0.6) && !ROADS.some((r) => z > r.z0 - 2 && z < r.z1 + 2);

/** A spot within `radius` of home, picked by `rng`; home itself if no open one turns up. */
export function strollTo(rng: Rng, home: Vec3, radius: number): { x: number; z: number } {
  for (let tries = 0; tries < 8; tries++) {
    const [angle, r] = [rng.range(0, Math.PI * 2), radius * Math.sqrt(rng.next())];
    const spot = { x: home.x + Math.sin(angle) * r, z: home.z + Math.cos(angle) * r };
    if (open(spot.x, spot.z)) return spot;
  }
  return { x: home.x, z: home.z };
}

export function createWanderers(scene: Scene, rng: Rng, cast: readonly Character[] = LEVEL.characters): Wanderers {
  const made = cast
    .filter((c) => c.wander !== undefined)
    .map((c) => {
      const at = PLACES[c.id] as Vec3;
      const home = { x: c.at.x, y: 0, z: c.at.z };
      Object.assign(at, home); // a new day: back at home
      const mesh = MeshBuilder.CreateSphere(`${c.id} body`, { diameter: WANDER.radius * 2, segments: 6 }, scene);
      mesh.isVisible = false; // the view draws them over it
      mesh.isPickable = false;
      mesh.position.set(home.x, WANDER.radius + 0.02, home.z);
      const aggregate = new PhysicsAggregate(mesh, PhysicsShapeType.SPHERE, { mass: WANDER.mass, friction: 0, restitution: 0 }, scene);
      aggregate.shape.filterMembershipMask = COLLISION_GROUPS.mover;
      const puck: Puck = createPuck(aggregate.body, { mass: WANDER.mass, radius: WANDER.radius, grip: WANDER.grip, airGrip: WANDER.grip });
      const w = { id: c.id, at, heading: ((c.facing ?? 180) * Math.PI) / 180, moving: false };
      return { w, c, home, mesh, aggregate, puck, to: strollTo(rng, home, c.wander!), pause: 0, ticks: 0 };
    });
  return {
    list: made.map((m) => m.w),
    walk(feet) {
      for (const m of made) {
        const near = distance2(feet, m.w.at) < WANDER.stopFor;
        const [dx, dz] = [m.to.x - m.w.at.x, m.to.z - m.w.at.z];
        const d = Math.hypot(dx, dz);
        if (!near && m.pause === 0 && (d < 0.4 || ++m.ticks > WANDER.giveUpTicks)) {
          [m.pause, m.ticks] = [Math.round(rng.range(WANDER.pause[0], WANDER.pause[1]) * 60), 0]; // there (or stuck): a rest, then on
          m.to = strollTo(rng, m.home, m.c.wander!);
        }
        if (m.pause > 0 && !near) m.pause--;
        m.w.moving = !near && m.pause === 0 && d >= 0.4;
        m.puck.walk(m.w.moving ? (dx / d) * WANDER.speed : 0, m.w.moving ? (dz / d) * WANDER.speed : 0);
        if (m.w.moving) m.w.heading = Math.atan2(dx, dz);
      }
    },
    observe() {
      for (const m of made) {
        m.puck.observe([], m.mesh.position.y);
        Object.assign(m.w.at, { x: m.mesh.position.x, z: m.mesh.position.z });
      }
    },
    dispose() {
      for (const m of made) {
        Object.assign(m.w.at, m.home);
        m.aggregate.dispose();
        m.mesh.dispose();
      }
    },
  };
}
