import { type Mesh, MeshBuilder, PhysicsAggregate, type PhysicsBody, PhysicsShapeType, Quaternion, type Scene } from "@babylonjs/core";
import { COLLISION_GROUPS, type Puck, type Touch, createPuck } from "@g/physics";
import { bumpedBy, knockback } from "./bump";
import { type Chick, scatter } from "./chicks";
import { type Vec3, groundAt } from "./layout";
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
const BODY = SETTINGS.chicks.body;
/** Walking, it slides on its pushes, as she does; rolling, it grips and bounces a little. */
const WALKING = { friction: 0, restitution: 0 };
const ROLLING = { friction: SETTINGS.chicks.roll.friction, restitution: SETTINGS.chicks.roll.bounce };

export interface ChickBodies {
  /** Before the physics step: each chick's body walks it towards where it's going (hopping up a curb), or stands. */
  before(chicks: readonly Chick[]): void;
  /**
   * After the physics step: each chick is where its body is; a rolling one, once still, stands up and runs for the
   * sidewalk. Then any chick a moving vehicle touches is knocked over. Returns those, by index.
   */
  after(chicks: Chick[], vehicles: readonly Vehicle[]): number[];
  /** Knocks chick `i` over at `v` (m/s): its body rolls as a ball, rolling as it goes. */
  start(chicks: Chick[], i: number, v: Vec3): void;
  dispose(): void;
}

interface Body {
  mesh: Mesh;
  aggregate: PhysicsAggregate;
  puck: Puck;
  contacts: Touch<PhysicsBody>[];
  roll?: { ticks: number; still: number };
}

/**
 * The chicks' bodies (pri-zwekg6t): each a little ball, a puck (@g/physics) that walks by pushes as she does, so her
 * yard's fence and gate stop it, and she can shove it. Hit by a vehicle, it's freed to roll like her tumble
 * (dec-8dwxyne), touching only the ground and the town's boxes, then locked upright again.
 */
export function createChickBodies(scene: Scene, chicks: readonly Chick[]): ChickBodies {
  let collides = 0; // what a standing chick touches: everything (the shape's own default)
  const bodies: Body[] = chicks.map((c, i) => {
    const mesh = MeshBuilder.CreateSphere(`chick ${i} body`, { diameter: CHICK_RADIUS * 2, segments: 6 }, scene);
    mesh.isVisible = false; // the chick is drawn over it
    mesh.isPickable = false;
    mesh.position.set(c.x, c.y + CHICK_RADIUS + 0.01, c.z);
    mesh.rotationQuaternion = Quaternion.Identity();
    const aggregate = new PhysicsAggregate(mesh, PhysicsShapeType.SPHERE, { mass: CHICK_MASS, ...WALKING }, scene);
    aggregate.shape.filterMembershipMask = COLLISION_GROUPS.mover;
    collides = aggregate.shape.filterCollideMask;
    const { body } = aggregate;
    body.setCollisionCallbackEnabled(true);
    const contacts: Touch<PhysicsBody>[] = [];
    body.getCollisionObservable().add((e) => {
      if (e.point) contacts.push({ body: e.collidedAgainst, point: { x: e.point.x, y: e.point.y, z: e.point.z } });
    });
    const puck = createPuck(body, { mass: CHICK_MASS, radius: CHICK_RADIUS, grip: BODY.grip, airGrip: BODY.grip / 4, rollingDamping: CHICK_DAMPING.spin });
    return { mesh, aggregate, puck, contacts };
  });
  const cleared = scene.onBeforePhysicsObservable.add(() => {
    for (const b of bodies) b.contacts.length = 0;
  });

  const start = (chicks: Chick[], i: number, v: Vec3) => {
    const b = bodies[i]!;
    const c = chicks[i]!;
    b.aggregate.shape.filterMembershipMask = COLLISION_GROUPS.ragdoll; // rolling, it lies on the terrain and passes through movers
    b.aggregate.shape.filterCollideMask = COLLISION_GROUPS.terrain;
    b.aggregate.shape.material = ROLLING;
    b.puck.knock(v);
    b.puck.free(); // rolling as it goes
    b.aggregate.body.setLinearDamping(CHICK_DAMPING.speed);
    b.roll = { ticks: 0, still: 0 };
    [c.state, c.to] = ["rolling", undefined];
  };
  const stand = (b: Body) => {
    b.roll = undefined;
    b.puck.lock();
    b.aggregate.shape.filterMembershipMask = COLLISION_GROUPS.mover;
    b.aggregate.shape.filterCollideMask = collides;
    b.aggregate.shape.material = WALKING;
  };

  return {
    before(chicks) {
      chicks.forEach((c, i) => {
        const b = bodies[i]!;
        if (b.roll) return;
        const to = c.to;
        const d = to ? Math.hypot(to.x - c.x, to.z - c.z) : 0;
        if (!to || d < 0.02) return b.puck.walk(0, 0);
        const v = Math.min(c.speed, d * 6) / d; // easing in as it arrives
        b.puck.walk((to.x - c.x) * v, (to.z - c.z) * v);
        // Something low just ahead (a curb): it hops up.
        const ahead = groundAt(c.x + ((to.x - c.x) / d) * 0.12, c.z + ((to.z - c.z) / d) * 0.12, 0, c.y + BODY.step);
        if (b.puck.grounded && ahead > c.y + 0.03) b.puck.rise(BODY.hop);
      });
    },
    after(chicks, vehicles) {
      chicks.forEach((c, i) => {
        const b = bodies[i]!;
        const { x, y, z } = b.mesh.position;
        Object.assign(c, { x, y: y - CHICK_RADIUS, z });
        if (!b.roll) return b.puck.observe(b.contacts, y);
        const q = b.mesh.rotationQuaternion!;
        c.turn = [q.x, q.y, q.z, q.w];
        const { body } = b.aggregate;
        const settled = settleStep(b.roll.still, ++b.roll.ticks, body.getLinearVelocity().length(), body.getAngularVelocity().length());
        b.roll.still = settled.still;
        if (!settled.done && y > -2) return;
        stand(b); // upright again, through the next step: from where its node is
        if (y <= -2) {
          c.y = groundAt(x, z); // off the edge of the world: back on it
          b.mesh.position.y = c.y + CHICK_RADIUS + 0.01;
        }
        c.turn = undefined;
        scatter(chicks, i);
      });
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
    start,
    dispose() {
      cleared.remove();
      for (const b of bodies) {
        b.aggregate.dispose();
        b.mesh.dispose();
      }
    },
  };
}
