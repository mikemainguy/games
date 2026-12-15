import {
  type IPhysicsEnginePluginV2,
  type Mesh,
  MeshBuilder,
  Physics6DoFConstraint,
  PhysicsAggregate,
  PhysicsBody,
  PhysicsConstraintAxis,
  PhysicsMotionType,
  PhysicsShapeSphere,
  PhysicsShapeType,
  Quaternion,
  type Scene,
  TransformNode,
  Vector3,
} from "@babylonjs/core";
import { COLLISION_GROUPS } from "@g/physics";
import { YARD } from "./layout";
import { SETTINGS } from "../settings";

export const GATE = SETTINGS.gate;
/** Her gate's hinge: its west post, in the yard's north fence. */
export const HINGE = { x: YARD.gate.x0, z: YARD.z1 } as const;

export interface Gate {
  /** Its panel: hidden (the view draws pickets over it), a dynamic body. */
  readonly mesh: Mesh;
  /** How far open it is (radians): 0 shut, more the further it's swung into the yard. */
  readonly angle: number;
  dispose(): void;
}

/**
 * The gate in her yard's fence (pri-zwekg6t): a panel hinged on its west post by a 6DoF joint that only lets it turn
 * about the upright, from shut (0) to `opens` into the yard. So pushing from outside swings it open, and from inside
 * only pushes it shut. The hinge's friction holds it wherever it's left: she can shove it, a chick can't.
 */
export function createGate(scene: Scene): Gate {
  const { width, height, thick } = GATE.size;
  const lift = 0.04; // clear of the ground: it swings without scraping
  const post = new TransformNode("gate post", scene);
  post.position.set(HINGE.x, lift + height / 2, HINGE.z);
  const hinge = new PhysicsBody(post, PhysicsMotionType.STATIC, false, scene);
  hinge.shape = new PhysicsShapeSphere(Vector3.Zero(), 0.02, scene);
  hinge.shape.filterMembershipMask = 0; // only something to hang from
  hinge.shape.filterCollideMask = 0;

  const mesh = MeshBuilder.CreateBox("gate", { width, height, depth: thick }, scene);
  mesh.isVisible = false;
  mesh.isPickable = false;
  mesh.position.set(HINGE.x + 0.03 + width / 2, lift + height / 2, HINGE.z);
  mesh.rotationQuaternion = Quaternion.Identity();
  const aggregate = new PhysicsAggregate(mesh, PhysicsShapeType.BOX, { mass: GATE.mass, friction: 0.3, restitution: 0 }, scene);
  aggregate.shape.filterMembershipMask = COLLISION_GROUPS.terrain; // a tumbling hen's parts land on it, as on the fence
  aggregate.shape.filterCollideMask = COLLISION_GROUPS.mover | COLLISION_GROUPS.ragdoll; // not the ground or the fence it hangs in
  aggregate.body.setAngularDamping(GATE.damping);

  // Both frames the same, so shut is the joint's rest; turning about the upright (+y turns +x towards -z: inward).
  const lock = (axis: PhysicsConstraintAxis) => ({ axis, minLimit: 0, maxLimit: 0 });
  const joint = new Physics6DoFConstraint(
    { pivotA: Vector3.Zero(), pivotB: new Vector3(-(0.03 + width / 2), 0, 0), axisA: Vector3.Right(), axisB: Vector3.Right(), perpAxisA: Vector3.Up(), perpAxisB: Vector3.Up() },
    [
      lock(PhysicsConstraintAxis.LINEAR_X),
      lock(PhysicsConstraintAxis.LINEAR_Y),
      lock(PhysicsConstraintAxis.LINEAR_Z),
      lock(PhysicsConstraintAxis.ANGULAR_X),
      lock(PhysicsConstraintAxis.ANGULAR_Z),
      { axis: PhysicsConstraintAxis.ANGULAR_Y, minLimit: 0, maxLimit: (GATE.opens * Math.PI) / 180 },
    ],
    scene,
  );
  hinge.addConstraint(aggregate.body, joint);
  const plugin = scene.getPhysicsEngine()!.getPhysicsPlugin() as IPhysicsEnginePluginV2;
  plugin.setAxisFriction(joint, PhysicsConstraintAxis.ANGULAR_Y, GATE.friction);

  return {
    mesh,
    get angle() {
      const q = mesh.rotationQuaternion!;
      return 2 * Math.atan2(q.y, q.w);
    },
    dispose() {
      joint.dispose();
      aggregate.dispose();
      mesh.dispose();
      hinge.dispose();
      post.dispose();
    },
  };
}
