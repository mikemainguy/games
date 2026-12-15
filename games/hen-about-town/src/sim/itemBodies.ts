import { type Mesh, Physics6DoFConstraint, PhysicsAggregate, PhysicsBody, PhysicsConstraintAxis, PhysicsMotionType, PhysicsShapeSphere, PhysicsShapeType, Quaternion, type Scene, TransformNode, Vector3 } from "@babylonjs/core";
import { COLLISION_GROUPS } from "@g/physics";
import type { ItemSpec } from "../levels";
import { ITEM_SHAPES, type ItemShape, centrePoint, grabPoint } from "../levels/itemShapes";
import { SETTINGS } from "../settings";
import { hullMesh } from "./buildingBodies";
import { ITEMS, type Errands, type ItemState } from "./errands";
import type { Vec3 } from "./layout";

/** Items with bodies are in their own group: lying about they touch the town and the movers, carried only the town. */
export const ITEM_GROUP = 0x8;
const BODY = SETTINGS.errands.body;
/** Set down this high over where it lies (its hull reaches a little under its origin): it drops into place. */
const LIFT = 0.03;

export interface ItemBodies {
  /** Before the physics step: her beak's anchor goes where she is now, and each body matches its item's state. */
  before(errands: Errands, feet: Vec3, facing: number): void;
  /** After the physics step: each item with a body is where its body is (`at`), turned as it is (`turn`). */
  after(errands: Errands): void;
  /** Each item's body, by index (none for items without a shape, or with someone). */
  readonly bodies: readonly (PhysicsBody | undefined)[];
  dispose(): void;
}

interface Made {
  mesh: Mesh;
  aggregate: PhysicsAggregate;
  joint?: Physics6DoFConstraint;
}

const TICKS_PER_SECOND = 60;

/** `from` turned toward `to` (radians) the short way round, by at most `step`. */
export function turnToward(from: number, to: number, step: number): number {
  const d = Math.atan2(Math.sin(to - from), Math.cos(to - from));
  return Math.abs(d) <= step ? to : from + Math.sign(d) * step;
}

/**
 * How an item dangles from her beak, facing her way: turned so its weight (`centre`) hangs straight under `grab`. Upside
 * down (rolled half round its front-to-back axis, so a handle points up into her beak), then tipped the least way
 * that brings its weight under. Her grip holds it like this.
 */
export function dangle(shape: ItemShape): Quaternion {
  const roll = Quaternion.RotationAxis(Vector3.Forward(), Math.PI);
  const down = new Vector3(...centrePoint(shape)).subtract(new Vector3(...grabPoint(shape))).normalize().applyRotationQuaternion(roll);
  const tip = new Quaternion();
  Quaternion.FromUnitVectorsToRef(down, Vector3.Down(), tip);
  return tip.multiply(roll);
}

/** Where her beak is, from her feet and the way she faces. */
export function beakAt(feet: Vec3, facing: number): Vector3 {
  return new Vector3(feet.x + Math.sin(facing) * BODY.beak.ahead, feet.y + BODY.beak.up, feet.z + Math.cos(facing) * BODY.beak.ahead);
}

/**
 * Items that are bodies (pri-zwekg6t, dec-wka13aq; those with a shape in itemShapes.json, the megaphone): lying about, a dynamic
 * convex hull on the ground, which she can knock about; carried, the same hanging from her beak by a ball-and-socket
 * joint at its `grab`, so it swings as she walks and falls where it is when she's bumped. With a neighbour (waiting
 * or handed over) it has no body. It dangles, its weight under its grab, held there by her grip (see `start`), not free. Her beak is an animated body that collides with nothing, moved to her each tick.
 */
export function createItemBodies(scene: Scene, items: readonly ItemSpec[] = ITEMS): ItemBodies {
  const node = new TransformNode("beak anchor", scene);
  const anchor = new PhysicsBody(node, PhysicsMotionType.ANIMATED, false, scene);
  anchor.shape = new PhysicsShapeSphere(Vector3.Zero(), 0.02, scene);
  anchor.shape.filterMembershipMask = 0;
  anchor.shape.filterCollideMask = 0;
  const made: (Made | undefined)[] = items.map(() => undefined);
  let held: number | undefined; // the way her beak faces (radians)
  const shapes = items.map((it) => ITEM_SHAPES[it.kind]);
  const hangs = shapes.map((shape) => shape && dangle(shape));

  const end = (i: number) => {
    const m = made[i];
    m?.joint?.dispose();
    m?.aggregate.dispose();
    m?.mesh.dispose();
    made[i] = undefined;
  };
  const start = (i: number, shape: ItemShape, at: Vector3, turn: Quaternion, carried: boolean) => {
    const mesh = hullMesh(scene, `item ${i} body`, shape.hull);
    mesh.isPickable = false;
    mesh.position.copyFrom(at);
    mesh.rotationQuaternion = turn;
    const aggregate = new PhysicsAggregate(mesh, PhysicsShapeType.CONVEX_HULL, { mass: BODY.mass, friction: BODY.friction, restitution: BODY.bounce }, scene);
    aggregate.body.setAngularDamping(BODY.damping.spin);
    aggregate.body.setLinearDamping(BODY.damping.speed);
    aggregate.shape.filterMembershipMask = ITEM_GROUP;
    aggregate.shape.filterCollideMask = carried ? COLLISION_GROUPS.terrain : COLLISION_GROUPS.terrain | COLLISION_GROUPS.mover;
    made[i] = { mesh, aggregate };
    if (!carried) return;
    // A ball-and-socket point at its grab (the linear axes locked there), with her grip on the turning axes: soft limits
    // round dangling (see `before`), free a little either way and a spring beyond, so it sways as she starts and stops
    // but doesn't swing round her beak. The frames on both bodies are the same, so its rest is the anchor's turn.
    const { range, stiffness, damping } = BODY.grip;
    const soft = (axis: PhysicsConstraintAxis) => ({ axis, minLimit: -range, maxLimit: range, stiffness, damping });
    const joint = new Physics6DoFConstraint(
      { pivotA: Vector3.Zero(), pivotB: new Vector3(...grabPoint(shape)), axisA: Vector3.Right(), axisB: Vector3.Right(), perpAxisA: Vector3.Up(), perpAxisB: Vector3.Up() },
      [
        { axis: PhysicsConstraintAxis.LINEAR_X, minLimit: 0, maxLimit: 0 },
        { axis: PhysicsConstraintAxis.LINEAR_Y, minLimit: 0, maxLimit: 0 },
        { axis: PhysicsConstraintAxis.LINEAR_Z, minLimit: 0, maxLimit: 0 },
        soft(PhysicsConstraintAxis.ANGULAR_X),
        soft(PhysicsConstraintAxis.ANGULAR_Y),
        soft(PhysicsConstraintAxis.ANGULAR_Z),
      ],
      scene,
    );
    anchor.addConstraint(aggregate.body, joint);
    made[i]!.joint = joint;
  };

  return {
    before(errands, feet, facing) {
      // The sim's facing jumps when she sets off the way she's turned to (keys turn her on the spot only in the view):
      // her beak swings round to it at BODY.beak.turnRate instead, so the item isn't flung.
      held = held === undefined ? facing : turnToward(held, facing, BODY.beak.turnRate / TICKS_PER_SECOND);
      const beak = beakAt(feet, held);
      const yaw = Quaternion.RotationYawPitchRoll(held, 0, 0);
      // The joint's rest is the anchor's turn (its frames are the bodies'), so the anchor is turned as what she carries
      // dangles: her grip pulls it that way, with gravity.
      const carried = errands.items.findIndex((s, i) => s.state === "carried" && shapes[i]);
      const hang = carried < 0 ? yaw : yaw.multiply(hangs[carried]!);
      anchor.setTargetTransform(beak, hang);
      errands.items.forEach((s, i) => {
        const shape = shapes[i];
        if (!shape) return;
        const m = made[i];
        if (s.state === "carried") {
          if (m?.joint) return;
          end(i);
          // Hung from the beak at once, dangling and facing her way: its grab where her beak is.
          const grab = new Vector3(...grabPoint(shape)).applyRotationQuaternion(hang);
          return start(i, shape, beak.subtract(grab), hang.clone(), true);
        }
        if (s.at === undefined) return end(i); // with someone
        if (!m) return start(i, shape, new Vector3(s.at.x, s.at.y + LIFT, s.at.z), Quaternion.FromArray(s.turn ?? [0, 0, 0, 1]), false);
        if (m.joint) {
          // Let go (dropped, or put down where it goes): it falls from where it hangs.
          m.joint.dispose();
          m.joint = undefined;
          m.aggregate.shape.filterCollideMask = COLLISION_GROUPS.terrain | COLLISION_GROUPS.mover;
        }
      });
    },
    after(errands) {
      errands.items.forEach((s, i) => {
        const m = made[i];
        if (!m) return;
        const { x, y, z } = m.mesh.position;
        const q = m.mesh.rotationQuaternion!;
        const turn = [q.x, q.y, q.z, q.w] as const;
        errands.items[i] = s.state === "carried" ? { ...s, turn } : ({ ...s, at: { x, y, z }, turn } satisfies ItemState);
      });
    },
    get bodies() {
      return made.map((m) => m?.aggregate.body);
    },
    dispose() {
      made.forEach((_, i) => end(i));
      anchor.shape?.dispose();
      anchor.dispose();
      node.dispose();
    },
  };
}
