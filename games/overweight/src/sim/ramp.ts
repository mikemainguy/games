import {
  HingeConstraint,
  type IPhysicsEnginePluginV2,
  type Mesh,
  MeshBuilder,
  PhysicsBody,
  PhysicsConstraintAxis,
  PhysicsConstraintAxisLimitMode,
  PhysicsMotionType,
  PhysicsShapeBox,
  PhysicsShapeContainer,
  Quaternion,
  type Scene,
  Vector3,
} from "@babylonjs/core";
import { createAnchor } from "./anchor";
import type { Beam } from "./beam";
import { inGroup } from "./groups";
import type { Vec3 } from "./vec";

export interface RampSpec {
  name: string;
  /** The hinge, in the plank's middle; the plank runs along x through it. */
  pivot: Vec3;
  /** From the pivot to each end (m). */
  arm: number;
  /** The walkway's width (z). */
  width: number;
  mass: number;
  /** How far it tips either way (radians). */
  limit: number;
  /** Where it starts (default 0): where it will rest, so nothing in its bins is thrown about. */
  startAngle?: number;
  /** A bin fixed along the front (-z) edge at each end: its length along the plank, its depth, its walls' height. */
  bin: { length: number; depth: number; wall: number };
}

const THICK = 0.15;
const T = 0.08;

/**
 * A seesaw plank to walk on (dec-47phqpd's beam, but solid): one dynamic body in the `pan` group, so the elf walks on
 * it and loads rest in it, on a hinge at its middle. A bin is fixed beside each end, along its front edge, for what
 * weighs it down. Its own mass sits at the pivot: only what's on it tips it. It's a `Beam`, so the room can list it.
 */
export function createRamp(scene: Scene, spec: RampSpec): Beam {
  const { name, pivot, arm, width, mass, limit, bin } = spec;
  const anchor = createAnchor(scene, `${name} pivot`, pivot);
  const mesh = MeshBuilder.CreateBox(name, { width: 2 * arm, height: THICK, depth: width }, scene);
  mesh.metadata = { kind: "deck" };
  mesh.rotationQuaternion = Quaternion.RotationAxis(Vector3.Forward(), spec.startAngle ?? 0);
  mesh.position.set(pivot.x, pivot.y, pivot.z);

  const shape = new PhysicsShapeContainer(scene);
  shape.addChild(new PhysicsShapeBox(Vector3.Zero(), Quaternion.Identity(), new Vector3(2 * arm, THICK, width), scene));
  const part = (label: string, centre: Vector3, size: Vector3) => {
    shape.addChild(new PhysicsShapeBox(centre, Quaternion.Identity(), size, scene));
    const look = MeshBuilder.CreateBox(`${name} ${label}`, { width: size.x, height: size.y, depth: size.z }, scene);
    look.parent = mesh;
    look.position.copyFrom(centre);
    look.metadata = { kind: "tray" };
  };
  // The bins: a floor level with the plank's, and walls on the three sides the plank doesn't close.
  for (const side of [-1, 1]) {
    const x = side * (arm - bin.length / 2);
    const z = -width / 2 - bin.depth / 2;
    const top = THICK / 2;
    part("bin floor", new Vector3(x, 0, z), new Vector3(bin.length, THICK, bin.depth));
    part("bin wall", new Vector3(x, top + bin.wall / 2, z - bin.depth / 2 + T / 2), new Vector3(bin.length, bin.wall, T));
    part("bin wall", new Vector3(side * (arm - T / 2), top + bin.wall / 2, z), new Vector3(T, bin.wall, bin.depth));
    part("bin wall", new Vector3(side * (arm - bin.length + T / 2), top + bin.wall / 2, z), new Vector3(T, bin.wall, bin.depth));
    // And a low kerb between bin and walkway, so nothing in the bin rolls out underfoot.
    part("bin kerb", new Vector3(x, top + 0.06, -width / 2 + T / 2), new Vector3(bin.length, 0.12, T));
  }
  inGroup(shape, "pan");
  shape.material = { friction: 0.9, restitution: 0 };
  const body = new PhysicsBody(mesh, PhysicsMotionType.DYNAMIC, false, scene);
  body.shape = shape;
  body.setMassProperties({ mass, centerOfMass: Vector3.Zero() });
  body.setAngularDamping(1.5);

  const hinge = new HingeConstraint(Vector3.Zero(), Vector3.Zero(), new Vector3(0, 0, 1), new Vector3(0, 0, 1), scene);
  anchor.body.addConstraint(body, hinge);
  const plugin = scene.getPhysicsEngine()!.getPhysicsPlugin() as IPhysicsEnginePluginV2;
  plugin.setAxisMode(hinge, PhysicsConstraintAxis.ANGULAR_X, PhysicsConstraintAxisLimitMode.LIMITED);
  plugin.setAxisMinLimit(hinge, PhysicsConstraintAxis.ANGULAR_X, -limit);
  plugin.setAxisMaxLimit(hinge, PhysicsConstraintAxis.ANGULAR_X, limit);

  const ends = [new Vector3(-arm, 0, 0), new Vector3(arm, 0, 0)] as const;
  return {
    mesh: mesh as Mesh,
    body,
    ends,
    hinge: Vector3.Zero(),
    trays: [null, null],
    get angle() {
      const q = mesh.rotationQuaternion!;
      return 2 * Math.atan2(q.z, q.w);
    },
    end(side) {
      const p = Vector3.TransformCoordinates(ends[side], mesh.computeWorldMatrix(true));
      return { x: p.x, y: p.y, z: p.z };
    },
    dispose() {
      body.dispose();
      shape.dispose();
      mesh.dispose(false, true);
      anchor.dispose();
    },
  };
}

/** Where a point fixed to the ramp, `local` in its own frame, is when the ramp is at `angle`. */
export function onRamp(pivot: Vec3, angle: number, local: Vec3): Vec3 {
  const p = new Vector3(local.x, local.y, local.z).applyRotationQuaternion(Quaternion.RotationAxis(Vector3.Forward(), angle));
  return { x: pivot.x + p.x, y: pivot.y + p.y, z: pivot.z + p.z };
}
