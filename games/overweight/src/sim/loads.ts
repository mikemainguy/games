import { type Mesh, MeshBuilder, PhysicsBody, PhysicsMotionType, PhysicsShapeBox, PhysicsShapeSphere, Quaternion, type Scene, TransformNode, Vector3 } from "@babylonjs/core";
import { inGroup } from "./groups";
import { PUDDLE, type Rect, gather, inRect, melt, needsRebuild, sizeFor } from "./growth";
import type { Vec3 } from "./vec";

export type LoadKind = "sack" | "present" | "crate" | "stick" | "match" | "ice" | "snowball" | "key";

/** Anything that can be carried, pushed or rolled, and weighs something. */
export interface Load {
  readonly name: string;
  readonly kind: LoadKind;
  /** The physics node (not drawn); `look` is drawn over it, scaled with its size. */
  readonly node: TransformNode;
  readonly look: Mesh;
  readonly body: PhysicsBody;
  readonly mass: number;
  /** Its size now: a box's edge, or a ball's radius. */
  readonly size: number;
  /** Gone (a melted puddle): no longer in the world. */
  readonly gone: boolean;
  /** After the step: melt or grow. `dt` in seconds. */
  update(dt: number, around: Surroundings): void;
  /** Takes it out of the world: a key into a pocket, a stick burnt. */
  remove(): void;
  dispose(): void;
}

export interface Surroundings {
  /** The room is warm (its fire's lit): ice melts faster. */
  warm: boolean;
  snow: readonly Rect[];
  /** It's held overhead: it neither melts faster nor gathers snow. */
  held: boolean;
}

export interface LoadSpec {
  name: string;
  kind: LoadKind;
  at: Vec3;
  mass: number;
  /** Box edge (m) or ball radius; a stick's length. */
  size: number;
}

/** A stick's thickness (m): it's `size` long. */
const STICK = 0.1;

/** A crate's edge (m): heavier is bigger, 0.31 m for 4 kg up to 0.55 m for 19 kg. */
export const crateEdge = (kg: number) => 0.25 + kg * 0.016;

/** A load: a box (or, for a snowball, a ball) of `mass`, in the `load` group. */
export function createLoad(scene: Scene, spec: LoadSpec): Load {
  const ball = spec.kind === "snowball";
  const extents = (size: number) => (spec.kind === "stick" ? new Vector3(size, STICK, STICK) : new Vector3(size, size, size));
  const node = new TransformNode(spec.name, scene);
  node.position.set(spec.at.x, spec.at.y, spec.at.z);
  node.rotationQuaternion = Quaternion.Identity();
  const look = ball ? MeshBuilder.CreateSphere(`${spec.name} look`, { diameter: 2, segments: 12 }, scene) : MeshBuilder.CreateBox(`${spec.name} look`, { size: 1 }, scene);
  look.parent = node;
  look.metadata = { kind: spec.kind };
  const body = new PhysicsBody(node, PhysicsMotionType.DYNAMIC, false, scene);
  let [mass, built, gone] = [spec.mass, spec.size, false];
  const shapeFor = (size: number) => {
    const shape = ball ? new PhysicsShapeSphere(Vector3.Zero(), size, scene) : new PhysicsShapeBox(Vector3.Zero(), Quaternion.Identity(), extents(size), scene);
    inGroup(shape, "load");
    shape.material = { friction: spec.kind === "ice" ? 0.05 : 0.8, restitution: 0 };
    return shape;
  };
  const build = (size: number) => {
    const old = body.shape;
    body.shape = shapeFor(size);
    old?.dispose();
    body.setMassProperties({ mass });
    built = size;
    look.scaling.copyFrom(ball ? new Vector3(size, size, size) : extents(size));
  };
  build(spec.size);
  // Snow drags: a pushed snowball rolls a little way and stops, rather than off across the room.
  body.setAngularDamping(ball ? 4 : 0.4);
  body.setLinearDamping(0.1);
  const vanish = () => {
    gone = true;
    body.shape?.dispose();
    body.dispose();
    node.setEnabled(false);
  };
  const sizeNow = () => (spec.kind === "ice" || ball ? sizeFor(mass, spec.mass, spec.size) : spec.size);

  return {
    name: spec.name,
    kind: spec.kind,
    node,
    look,
    body,
    get mass() {
      return mass;
    },
    get size() {
      return sizeNow();
    },
    get gone() {
      return gone;
    },
    update(dt, around) {
      if (gone) return;
      const p = node.position;
      if (spec.kind === "ice") {
        mass = melt(mass, dt, around.warm && !around.held);
        if (mass < PUDDLE) return vanish();
      } else if (ball && !around.held) {
        const v = body.getLinearVelocity();
        const resting = p.y - built < 0.12;
        if (resting && around.snow.some((r) => inRect(r, p.x, p.z))) mass = gather(mass, Math.hypot(v.x, v.z) * dt);
      } else return;
      const size = sizeNow();
      if (needsRebuild(built, size)) build(size);
      else body.setMassProperties({ mass });
      look.scaling.setAll(size);
    },
    remove() {
      if (!gone) vanish();
    },
    dispose() {
      if (!gone) {
        body.shape?.dispose();
        body.dispose();
      }
      look.dispose();
      node.dispose();
    },
  };
}
