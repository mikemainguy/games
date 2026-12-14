import {
  BallAndSocketConstraint,
  type Mesh,
  MeshBuilder,
  PhysicsAggregate,
  PhysicsMotionType,
  PhysicsPrestepType,
  PhysicsShapeType,
  Quaternion,
  type Scene,
  Vector3,
} from "@babylonjs/core";
import { type PartSpec, type Triple, createRagdoll as buildRagdoll } from "@g/physics";
import type { Vec3 } from "./rules";

type V3 = Triple;

export type PartName = "torso" | "head" | "armL" | "armR" | "legL" | "legR";

/**
 * Punch's plush orangutan, Oran-Mama, as a ragdoll (@g/physics): six soft parts on ball joints, about 45 cm
 * tall, laid out round the torso. Long orangutan arms. The view draws the model over these bodies (the GLB's
 * parts share these names). Like every ragdoll, it lies on the terrain and passes through the monkeys.
 */
export const PARTS: readonly PartSpec<PartName>[] = [
  { name: "torso", shape: "sphere", radius: 0.085, mass: 0.12, at: [0, 0, 0] },
  { name: "head", from: "torso", shape: "sphere", radius: 0.07, mass: 0.06, at: [0, 0.15, 0.005], joint: [0, 0.08, 0] },
  { name: "armL", from: "torso", shape: "capsule", radius: 0.026, length: 0.22, mass: 0.025, at: [0.105, -0.03, 0], joint: [0.085, 0.06, 0] },
  { name: "armR", from: "torso", shape: "capsule", radius: 0.026, length: 0.22, mass: 0.025, at: [-0.105, -0.03, 0], joint: [-0.085, 0.06, 0] },
  { name: "legL", from: "torso", shape: "capsule", radius: 0.03, length: 0.13, mass: 0.03, at: [0.045, -0.135, 0.01], joint: [0.045, -0.07, 0] },
  { name: "legR", from: "torso", shape: "capsule", radius: 0.03, length: 0.13, mass: 0.03, at: [-0.045, -0.135, 0.01], joint: [-0.045, -0.07, 0] },
];

/** The paw Punch holds it by: the end of its right arm, relative to that arm's centre. */
export const PAW: V3 = [0, -0.11 + 0.026, 0];

export interface Ragdoll {
  readonly parts: Readonly<Record<PartName, Mesh>>;
  /** Where the torso is now. */
  readonly at: Readonly<Vec3>;
  readonly held: boolean;
  /** Before the physics step: the hand holding it goes here (where Punch's hand is). */
  hold(hand: Vec3): void;
  /** Lets go: it falls where it is. */
  drop(): void;
  /** Takes hold of its paw again, from wherever Punch's hand is now (it swings up to it). */
  grab(hand: Vec3): void;
  /** Moves it, still and upright, to hang from `hand`: for when it must come back at once (dusk). */
  fetch(hand: Vec3): void;
  dispose(): void;
}

const v = ([x, y, z]: V3) => new Vector3(x, y, z);
const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];

/** Builds the ragdoll hanging by its paw from `hand`, held. */
export function createRagdoll(scene: Scene, hand: Vec3): Ragdoll {
  const armR = PARTS.find((p) => p.name === "armR")!;
  // Upright, hanging from the paw: the torso sits this far from the hand.
  const torsoFromHand = sub([0, 0, 0], [armR.at[0] + PAW[0], armR.at[1] + PAW[1], armR.at[2] + PAW[2]]);
  const place = (h: Vec3, part: PartSpec) => new Vector3(h.x + torsoFromHand[0] + part.at[0], h.y + torsoFromHand[1] + part.at[1], h.z + torsoFromHand[2] + part.at[2]);

  const doll = buildRagdoll(scene, PARTS, { prefix: "plush", origin: place(hand, PARTS[0]!), friction: 0.9, linearDamping: 0.6, angularDamping: 2.5 });
  const { parts } = doll;
  const bodyOf = (name: PartName) => doll.bodies[name];

  // The hand: a body Punch's paw is jointed to, moved each tick to where his hand is. It touches nothing.
  const handMesh = MeshBuilder.CreateSphere("plush-hand", { diameter: 0.04, segments: 4 }, scene);
  handMesh.position.set(hand.x, hand.y, hand.z);
  handMesh.rotationQuaternion = Quaternion.Identity();
  handMesh.isVisible = false;
  const handAggregate = new PhysicsAggregate(handMesh, PhysicsShapeType.SPHERE, { mass: 0 }, scene);
  handAggregate.body.setMotionType(PhysicsMotionType.ANIMATED);
  handAggregate.shape.filterMembershipMask = 0;
  handAggregate.shape.filterCollideMask = 0;
  let grip: BallAndSocketConstraint | undefined;
  const take = () => {
    grip = new BallAndSocketConstraint(Vector3.Zero(), v(PAW), Vector3.Up(), Vector3.Up(), scene);
    handAggregate.body.addConstraint(bodyOf("armR"), grip);
    for (const body of Object.values(doll.bodies)) body.setLinearVelocity(body.getLinearVelocity()); // wakes it if it lay asleep
  };
  const moveHand = (to: Vec3) => {
    handMesh.position.set(to.x, to.y, to.z);
    handAggregate.body.setTargetTransform(handMesh.position.clone(), Quaternion.Identity());
  };
  take();

  let teleporting = 0; // holds left before the teleport is over: it must last through one physics step
  let reaching = false; // the hand is on its way to the paw: it takes hold once there, after the next step
  const at = { x: 0, y: 0, z: 0 };
  const torso = parts.torso;
  return {
    parts,
    get at() {
      at.x = torso.position.x;
      at.y = torso.position.y;
      at.z = torso.position.z;
      return at;
    },
    get held() {
      return grip !== undefined || reaching;
    },
    hold(to) {
      if (teleporting > 0 && --teleporting === 0) for (const body of Object.values(doll.bodies)) body.setPrestepType(PhysicsPrestepType.DISABLED); // back to physics
      if (reaching) take();
      reaching = false;
      moveHand(to);
    },
    drop() {
      grip?.dispose();
      grip = undefined;
    },
    grab(to) {
      if (grip || reaching) return;
      moveHand(to);
      reaching = true;
    },
    fetch(to) {
      grip?.dispose();
      grip = undefined;
      reaching = false;
      teleporting = 2; // through the next physics step only
      PARTS.forEach((part) => {
        const body = doll.bodies[part.name];
        body.setPrestepType(PhysicsPrestepType.TELEPORT);
        parts[part.name].position.copyFrom(place(to, part));
        parts[part.name].rotationQuaternion = Quaternion.Identity();
        parts[part.name].computeWorldMatrix(true); // the teleport reads its world position
        body.setLinearVelocity(Vector3.Zero());
        body.setAngularVelocity(Vector3.Zero());
      });
      moveHand(to);
      reaching = true;
    },
    dispose() {
      grip?.dispose();
      doll.dispose();
      handAggregate.dispose();
      handMesh.dispose();
    },
  };
}
