import {
  type Mesh,
  MeshBuilder,
  Physics6DoFConstraint,
  PhysicsAggregate,
  PhysicsConstraintAxis,
  PhysicsShapeType,
  Quaternion,
  type Scene,
  Vector3,
} from "@babylonjs/core";
import { MAX_TILT_DEGREES, PLATFORM_RADIUS, PLATFORM_THICKNESS, type Vec3, springTorque, tiltDegrees } from "./rules";

export const PLATFORM_MASS = 20;
const STEP_SECONDS = 1 / 60;

export interface Platform {
  readonly mesh: Mesh;
  readonly pivot: Mesh;
  /** The platform's up direction in world space. */
  up(): Vec3;
  /** The tilt from level, in degrees. */
  tilt(): number;
  /** Pulls the platform back toward level for one tick, stiffer the more the stack leans on it. */
  balance(moment: number): void;
  dispose(): void;
}

/**
 * A disc joined at its centre to a fixed pivot. The joint lets it tip any
 * way up to MAX_TILT_DEGREES but not slide or spin; a spring torque each tick
 * brings it back toward level.
 */
export function createPlatform(scene: Scene): Platform {
  const pivot = MeshBuilder.CreateSphere("pivot", { diameter: 0.3 }, scene);
  const pivotBody = new PhysicsAggregate(pivot, PhysicsShapeType.SPHERE, { mass: 0 }, scene);

  const mesh = MeshBuilder.CreateCylinder(
    "platform",
    { diameter: PLATFORM_RADIUS * 2, height: PLATFORM_THICKNESS, tessellation: 48 },
    scene,
  );
  mesh.rotationQuaternion = Quaternion.Identity();
  const body = new PhysicsAggregate(mesh, PhysicsShapeType.CYLINDER, { mass: PLATFORM_MASS, friction: 0.8 }, scene);

  const limit = (MAX_TILT_DEGREES * Math.PI) / 180;
  const fixed = (axis: PhysicsConstraintAxis) => ({ axis, minLimit: 0, maxLimit: 0 });
  const joint = new Physics6DoFConstraint(
    { pivotA: Vector3.Zero(), pivotB: Vector3.Zero() },
    [
      fixed(PhysicsConstraintAxis.LINEAR_X),
      fixed(PhysicsConstraintAxis.LINEAR_Y),
      fixed(PhysicsConstraintAxis.LINEAR_Z),
      fixed(PhysicsConstraintAxis.ANGULAR_Y),
      { axis: PhysicsConstraintAxis.ANGULAR_X, minLimit: -limit, maxLimit: limit },
      { axis: PhysicsConstraintAxis.ANGULAR_Z, minLimit: -limit, maxLimit: limit },
    ],
    scene,
  );
  pivotBody.body.addConstraint(body.body, joint);

  const spin = new Vector3();
  const up = () => {
    const u = Vector3.Up().applyRotationQuaternion(mesh.rotationQuaternion!);
    return { x: u.x, y: u.y, z: u.z };
  };

  return {
    mesh,
    pivot,
    up,
    tilt: () => tiltDegrees(up().y),
    balance(moment) {
      body.body.getAngularVelocityToRef(spin);
      const torque = springTorque(up(), spin, moment);
      body.body.applyAngularImpulse(new Vector3(torque.x, torque.y, torque.z).scaleInPlace(STEP_SECONDS));
    },
    dispose() {
      joint.dispose();
      body.dispose();
      pivotBody.dispose();
      mesh.dispose();
      pivot.dispose();
    },
  };
}
