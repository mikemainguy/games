import { type Mesh, MeshBuilder, PhysicsAggregate, PhysicsShapeType, Quaternion, type Scene, Vector3 } from "@babylonjs/core";
import { COLLISION_GROUPS } from "@g/physics";
import { bumpedBy, knockback } from "./bump";
import { type Chick, scatter } from "./chicks";
import type { Vec3 } from "./layout";
import type { Vehicle } from "./traffic";
import { settleStep } from "./tumble";
import { SETTINGS } from "../settings";

/** A chick's ball: about its fluffy body, and light. */
export const CHICK_RADIUS = SETTINGS.chicks.roll.radius;
export const CHICK_MASS = SETTINGS.chicks.roll.mass;
/** A vehicle knocks a chick this much harder than her along the road and out of it (it's tiny, and light), and less high. */
export const CHICK_KNOCK = { aside: SETTINGS.chicks.roll.knockAside, up: SETTINGS.chicks.roll.knockUp };
/** Its rolling resistance (her ball has 2 and 0.5, and her flopping parts besides): with the harder knock, it rolls about twice as far as she does, and lies still within 5 s. */
export const CHICK_DAMPING = SETTINGS.chicks.roll.damping;

export interface ChickRolls {
  /** Knocks chick `i` over at `v` (m/s): it becomes a ball, rolling as it goes. */
  start(chicks: Chick[], i: number, v: Vec3): void;
  /**
   * After the physics step: each rolling chick follows its ball, and once still runs for the sidewalk; then any
   * chick a moving vehicle touches is knocked over. Returns those, by index.
   */
  step(chicks: Chick[], vehicles: readonly Vehicle[]): number[];
  dispose(): void;
}

interface Roll {
  mesh: Mesh;
  aggregate: PhysicsAggregate;
  ticks: number;
  still: number;
}

/** A hit chick rolls like her tumble (dec-8dwxyne), without the ragdoll: a ball on the ground and the town's boxes. */
export function createChickRolls(scene: Scene): ChickRolls {
  const rolls = new Map<number, Roll>();
  const end = (i: number) => {
    const roll = rolls.get(i);
    roll?.aggregate.dispose();
    roll?.mesh.dispose();
    rolls.delete(i);
  };
  const start = (chicks: Chick[], i: number, v: Vec3) => {
    end(i);
    const c = chicks[i]!;
    const mesh = MeshBuilder.CreateSphere(`chick ${i} ball`, { diameter: CHICK_RADIUS * 2, segments: 6 }, scene);
    mesh.isVisible = false; // the chick is drawn over it
    mesh.position.set(c.x, c.y + CHICK_RADIUS + 0.01, c.z);
    mesh.rotationQuaternion = Quaternion.Identity();
    const aggregate = new PhysicsAggregate(mesh, PhysicsShapeType.SPHERE, { mass: CHICK_MASS, friction: SETTINGS.chicks.roll.friction, restitution: SETTINGS.chicks.roll.bounce }, scene);
    aggregate.shape.filterMembershipMask = COLLISION_GROUPS.ragdoll;
    aggregate.shape.filterCollideMask = COLLISION_GROUPS.terrain;
    const { body } = aggregate;
    body.setLinearDamping(CHICK_DAMPING.speed);
    body.setAngularDamping(CHICK_DAMPING.spin);
    const velocity = new Vector3(v.x, v.y, v.z);
    body.setLinearVelocity(velocity);
    body.setAngularVelocity(Vector3.Cross(Vector3.Up(), velocity).scaleInPlace(1 / CHICK_RADIUS)); // rolling as it goes
    rolls.set(i, { mesh, aggregate, ticks: 0, still: 0 });
    c.state = "rolling";
    c.to = undefined;
  };
  return {
    start,
    step(chicks, vehicles) {
      for (const [i, roll] of rolls) {
        const c = chicks[i]!;
        const { body } = roll.aggregate;
        const { x, y, z } = roll.mesh.position;
        const q = roll.mesh.rotationQuaternion!;
        Object.assign(c, { x, y: Math.max(0, y - CHICK_RADIUS), z, turn: [q.x, q.y, q.z, q.w] });
        const settled = settleStep(roll.still, ++roll.ticks, body.getLinearVelocity().length(), body.getAngularVelocity().length());
        roll.still = settled.still;
        if (!settled.done && y > -2) continue;
        end(i);
        c.turn = undefined;
        scatter(chicks, i);
      }
      const hit: number[] = [];
      chicks.forEach((c, i) => {
        const by = c.state === "home" || c.state === "rolling" ? undefined : bumpedBy(vehicles, c, SETTINGS.chicks.hitRadius);
        if (!by) return;
        const v = knockback(by, c);
        start(chicks, i, { x: v.x * CHICK_KNOCK.aside, y: v.y * CHICK_KNOCK.up, z: v.z * CHICK_KNOCK.aside });
        hit.push(i);
      });
      return hit;
    },
    dispose() {
      for (const i of [...rolls.keys()]) end(i);
    },
  };
}
