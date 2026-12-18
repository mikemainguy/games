import {
  BallAndSocketConstraint,
  HingeConstraint,
  type IPhysicsEnginePluginV2,
  type Mesh,
  MeshBuilder,
  type PhysicsBody,
  PhysicsAggregate,
  PhysicsConstraintAxis,
  PhysicsConstraintAxisLimitMode,
  PhysicsShapeType,
  Quaternion,
  type Scene,
  Vector3,
} from "@babylonjs/core";
import { createAnchor } from "./anchor";
import { inGroup } from "./groups";
import { type Tray, type TraySpec, createTray } from "./tray";
import type { Vec3 } from "./vec";

/** One end's load: a tray hanging `drop` below the end, on a ball joint (so it hangs level whatever the beam does). */
export interface Hanger extends TraySpec {
  drop: number;
}

export interface BeamSpec {
  name: string;
  /** The hinge, set in a wall; the beam lies along x through it, level at rest. */
  pivot: Vec3;
  /** From the pivot to each end (m): -x end and +x end. Unequal arms make a steelyard. */
  arms: [number, number];
  /**
   * How far below the pivot the ends are (m). 0 (the default) balances on a knife edge: any difference tips it all
   * the way, as a door's beam should. Ends below the pivot make a scale whose angle shows by how much.
   */
  sag?: number;
  /** How quickly it stops swinging (angular damping): a scale wants a lot, so its needle settles. Default 1.5. */
  damping?: number;
  mass: number;
  /** How far it can tip either way (radians). */
  limit: number;
  /**
   * Turns the whole beam about the vertical (radians). 0 (the default) runs it left to right, its arms along x;
   * -π/2 runs it front to back, along a side wall, with its "+x" end at the back.
   */
  yaw?: number;
  /** The angle it starts at (default 0, level): where it will rest, so nothing on it is thrown about as it settles. */
  startAngle?: number;
  /** What hangs from the -x end and the +x end, if anything. */
  hang: [Hanger | null, Hanger | null];
}

export interface Beam {
  readonly mesh: Mesh;
  readonly body: PhysicsBody;
  /** Each end, in the beam's own frame: where ropes attach. */
  readonly ends: readonly [Vector3, Vector3];
  /** The hinge, in the beam's own frame (its middle is the frame's origin, so with unequal arms they differ). */
  readonly hinge: Vector3;
  /** Its tip (radians, about its hinge): positive when the +x end is up. The gauge. */
  readonly angle: number;
  /** Where each end is now. */
  end(side: 0 | 1): Vec3;
  readonly trays: [Tray | null, Tray | null];
  dispose(): void;
}

/**
 * A balance beam (dec-47phqpd): a dynamic bar on a hinge, with trays hanging from its ends on ball joints. The side
 * that carries more (times its arm) goes down, and the trays stay level as they hang. Doors and bridges are
 * worked by ropes from an end (linkage.ts). Everything is real joints: no weights are summed anywhere.
 */
export function createBeam(scene: Scene, spec: BeamSpec): Beam {
  const { name, pivot, arms, mass, limit } = spec;
  const turn = Quaternion.RotationAxis(Vector3.Up(), spec.yaw ?? 0);
  const anchor = createAnchor(scene, `${name} pivot`, pivot, turn);
  const length = arms[0] + arms[1];
  const mesh = MeshBuilder.CreateBox(name, { width: length, height: 0.18, depth: 0.18 }, scene);
  const offset = (arms[1] - arms[0]) / 2; // the bar's middle, from the pivot
  const start = spec.startAngle ?? 0;
  // Tipped by `start` about its own z, then turned by `yaw`; its middle is `offset` along it from the hinge.
  mesh.rotationQuaternion = turn.multiply(Quaternion.RotationAxis(Vector3.Forward(), start));
  mesh.position.copyFrom(new Vector3(offset, 0, 0).applyRotationQuaternion(mesh.rotationQuaternion).addInPlace(new Vector3(pivot.x, pivot.y, pivot.z)));
  mesh.metadata = { kind: "beam" };
  const aggregate = new PhysicsAggregate(mesh, PhysicsShapeType.BOX, { mass }, scene);
  inGroup(aggregate.shape, "mechanism");
  aggregate.body.setAngularDamping(spec.damping ?? 1.5);
  // Its mass sits at the pivot, whatever its arms: so only what hangs from it tips it.
  aggregate.body.setMassProperties({ mass, centerOfMass: new Vector3(-offset, 0, 0) });

  const hinge = new HingeConstraint(Vector3.Zero(), new Vector3(-offset, 0, 0), new Vector3(0, 0, 1), new Vector3(0, 0, 1), scene);
  anchor.body.addConstraint(aggregate.body, hinge);
  const plugin = scene.getPhysicsEngine()!.getPhysicsPlugin() as IPhysicsEnginePluginV2;
  plugin.setAxisMode(hinge, PhysicsConstraintAxis.ANGULAR_X, PhysicsConstraintAxisLimitMode.LIMITED);
  plugin.setAxisMinLimit(hinge, PhysicsConstraintAxis.ANGULAR_X, -limit);
  plugin.setAxisMaxLimit(hinge, PhysicsConstraintAxis.ANGULAR_X, limit);

  const sag = spec.sag ?? 0;
  const ends = [new Vector3(-arms[0] - offset, -sag, 0), new Vector3(arms[1] - offset, -sag, 0)] as const;
  const trays = spec.hang.map((h, i) => {
    if (!h) return null;
    const at = Vector3.TransformCoordinates(ends[i]!, mesh.computeWorldMatrix(true)).subtractFromFloats(0, h.drop, 0);
    const tray = createTray(scene, h, at);
    const joint = new BallAndSocketConstraint(ends[i]!.clone(), new Vector3(0, h.drop, 0), Vector3.Right(), Vector3.Right(), scene);
    aggregate.body.addConstraint(tray.body, joint);
    return tray;
  }) as [Tray | null, Tray | null];

  return {
    mesh,
    body: aggregate.body,
    ends,
    hinge: new Vector3(-offset, 0, 0),
    trays,
    get angle() {
      const q = Quaternion.Inverse(turn).multiply(mesh.rotationQuaternion!);
      return 2 * Math.atan2(q.z, q.w);
    },
    end(side) {
      const p = Vector3.TransformCoordinates(ends[side], mesh.computeWorldMatrix(true));
      return { x: p.x, y: p.y, z: p.z };
    },
    dispose() {
      for (const t of trays) t?.dispose();
      aggregate.dispose();
      mesh.dispose();
      anchor.dispose();
    },
  };
}
