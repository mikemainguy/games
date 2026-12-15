import { type Mesh, MeshBuilder, PhysicsAggregate, PhysicsShapeType, Quaternion, type Scene, Vector3 } from "@babylonjs/core";
import { COLLISION_GROUPS, type FixedStepPhysics } from "@g/physics";
import { FEATHER, type Feathers, away, notGrass, sendHome } from "./feathers";
import { BOUNDS, BOXES, type Box, ROOF, groundAt } from "./layout";
import type { Vehicle } from "./traffic";
import { isStill } from "./tumble";

/** Still on grass this many ticks, it's down; lying low and slow on anything else this long (the breeze may be
 * nudging it along a curb), a gust takes it. */
const STILL_TICKS = 20;
const SLOW = 0.3;
/** A feather that hasn't come down in this long goes back where it was put. */
const MAX_TICKS = 60 * 60;

export interface FeatherBodies {
  /**
   * After the physics step: each floating feather gets a body if it has none, follows it, gusts off anything it's
   * come to rest on that isn't grass, and once still on grass lies there, its body gone.
   */
  step(feathers: Feathers, vehicles: readonly Vehicle[]): void;
  dispose(): void;
}

/**
 * The pitched roofs, as two thin slopes each, that only feathers touch (the hen never gets that high, and her body
 * would otherwise find them): a feather lands on the tiles, not inside them, and slides.
 */
function roofSlopes(scene: Scene, boxes: readonly Box[]): PhysicsAggregate[] {
  return boxes
    .filter((b) => b.kind === "house" || b.kind === "coop")
    .flatMap((b) => {
      const half = (b.z1 - b.z0) / 2 + ROOF.eave;
      const rise = half * 2 * ROOF.pitch;
      const slope = Math.atan2(rise, half);
      return [-1, 1].map((side) => {
        const mesh = MeshBuilder.CreateBox(`${b.name} roof ${side}`, { width: b.x1 - b.x0 + ROOF.eave * 2, height: 0.04, depth: Math.hypot(half, rise) }, scene);
        mesh.isVisible = false;
        mesh.isPickable = false; // the camera sees the view's roof, not this
        mesh.position.set((b.x0 + b.x1) / 2, b.y1 + rise / 2 - 0.02, (b.z0 + b.z1) / 2 + (side * half) / 2);
        mesh.rotationQuaternion = Quaternion.RotationAxis(Vector3.Right(), side * slope); // down to the eave on its side
        const aggregate = new PhysicsAggregate(mesh, PhysicsShapeType.BOX, { mass: 0, friction: 0.5 }, scene);
        aggregate.shape.filterMembershipMask = COLLISION_GROUPS.terrain;
        aggregate.shape.filterCollideMask = COLLISION_GROUPS.ragdoll; // feathers only
        return aggregate;
      });
    });
}

interface Float {
  mesh: Mesh;
  aggregate: PhysicsAggregate;
  ticks: number;
  still: number;
  /** A gust blowing it: the force, and ticks left. */
  gust?: { force: Vector3; ticks: number };
}

/**
 * Feathers floating down (dec-yrvqgpd): a light, broad, thin body in the plugin's air (world.ts fills the world with
 * it, and a breeze), so drag, not a script, sets how slowly it falls and which way it drifts (pri-zwekg6t).
 */
export function createFeatherBodies(scene: Scene, physics: FixedStepPhysics, boxes: readonly Box[] = BOXES): FeatherBodies {
  const roofs = roofSlopes(scene, boxes);
  const floats = new Map<number, Float>();
  const end = (i: number) => {
    floats.get(i)?.aggregate.dispose();
    floats.get(i)?.mesh.dispose();
    floats.delete(i);
  };
  const start = (i: number, at: { x: number; y: number; z: number }) => {
    const { width, thick, length } = FEATHER.size;
    const mesh = MeshBuilder.CreateBox(`feather ${i} body`, { width, height: thick, depth: length }, scene);
    mesh.isVisible = false; // the view draws the plume over it
    mesh.position.set(at.x, at.y, at.z);
    mesh.rotationQuaternion = Quaternion.FromEulerAngles(0.35, i * 1.7, 0.25); // tipped: it slides and flutters as it falls
    const aggregate = new PhysicsAggregate(mesh, PhysicsShapeType.BOX, { mass: FEATHER.mass, friction: 0.6, restitution: 0 }, scene);
    aggregate.shape.filterMembershipMask = COLLISION_GROUPS.ragdoll;
    aggregate.shape.filterCollideMask = COLLISION_GROUPS.terrain | COLLISION_GROUPS.mover; // the town, the roofs, the traffic, her
    physics.plugin.setFluidDrag(aggregate.body, { dragCoefficient: FEATHER.drag });
    aggregate.body.setAngularVelocity(new Vector3(0.6, 0.4, -0.5));
    floats.set(i, { mesh, aggregate, ticks: 0, still: 0 });
  };
  return {
    step(feathers, vehicles) {
      feathers.list.forEach((f, i) => {
        if (f.state !== "floating") return end(i);
        if (!floats.has(i)) return start(i, f);
        const float = floats.get(i)!;
        const { body } = float.aggregate;
        const { x, y, z } = float.mesh.position;
        const q = float.mesh.rotationQuaternion!;
        Object.assign(f, { x, y, z, turn: [q.x, q.y, q.z, q.w] });
        float.ticks++;
        const under = notGrass(x, z, vehicles);
        const speed = body.getLinearVelocity().length();
        const resting = under ? speed < SLOW && y < under.top + 0.25 : isStill(speed, body.getAngularVelocity().length());
        float.still = resting ? float.still + 1 : 0;
        if (x < BOUNDS.x0 || x > BOUNDS.x1 || z < BOUNDS.z0 || z > BOUNDS.z1 || y < -2 || float.ticks > MAX_TICKS) {
          sendHome(f);
          return end(i);
        }
        if (float.gust && float.gust.ticks-- > 0) {
          body.applyForce(float.gust.force, float.mesh.getAbsolutePosition().add(new Vector3(0.03, 0, 0.08))); // off-centre: it tumbles
          return;
        }
        if (float.still < STILL_TICKS) return;
        if (under) {
          const off = away(under, x, z);
          const weight = FEATHER.mass * 9.81;
          float.gust = { force: new Vector3(off.x * FEATHER.gust.off, FEATHER.gust.up, off.z * FEATHER.gust.off).scaleInPlace(weight), ticks: Math.round(FEATHER.gust.seconds * 60) };
          float.still = 0;
        } else {
          Object.assign(f, { state: "lying", y: groundAt(x, z), turn: undefined });
          end(i);
        }
      });
    },
    dispose() {
      for (const i of [...floats.keys()]) end(i);
      for (const r of roofs) r.dispose();
    },
  };
}
