import { LockConstraint, type Mesh, MeshBuilder, PhysicsAggregate, type PhysicsBody, PhysicsShapeType, Quaternion, type Scene, Vector3 } from "@babylonjs/core";
import { type Puck, type Touch, createPuck } from "@g/physics";
import { facing as faceOf, nearestLiftable } from "./carry";
import { inGroup } from "./groups";
import type { Input } from "./input";
import type { Load } from "./loads";
import type { Vec3 } from "./vec";

export const ELF = {
  mass: 30,
  radius: 0.35,
  /** Walking speed (m/s), and how fast it gets there (m/s per tick) on its feet and in the air. */
  speed: 3.2,
  grip: 0.35,
  airGrip: 0.08,
  jump: 4.6,
  /** A held thing sits this far above its centre (plus half the thing). */
  overhead: 0.55,
  /** A toss, on the move: forward and up (m/s). */
  toss: { forward: 2.4, up: 2.2 },
  /** Putting it down, standing still: a gentle lob just in front (m/s). */
  set: { forward: 1.0, up: 0.6 },
} as const;

export interface Elf {
  readonly mesh: Mesh;
  readonly body: PhysicsBody;
  /** Radians about y: 0 faces +z. */
  readonly facing: number;
  readonly grounded: boolean;
  readonly holding: Load | undefined;
  /** Before the step: walk, jump, pick up or toss. `loads` are what it could pick up. */
  act(input: Input, loads: readonly Load[]): void;
  /** After the step: its footing, from what it touched. */
  observe(): void;
  /** Lets go of what it holds, without tossing it (a reset, or the thing melted away). */
  release(): void;
  dispose(): void;
}

/** The elf: a 30 kg puck (@g/physics) that walks by impulses and carries one thing overhead on a lock joint. */
export function createElf(scene: Scene, at: Vec3): Elf {
  const mesh = MeshBuilder.CreateSphere("elf", { diameter: ELF.radius * 2, segments: 8 }, scene);
  mesh.position.set(at.x, at.y + ELF.radius + 0.02, at.z);
  mesh.rotationQuaternion = Quaternion.Identity();
  mesh.isVisible = false; // the view draws the elf over it
  const aggregate = new PhysicsAggregate(mesh, PhysicsShapeType.SPHERE, { mass: ELF.mass, friction: 0.6, restitution: 0 }, scene);
  inGroup(aggregate.shape, "mover");
  const body = aggregate.body;
  body.setCollisionCallbackEnabled(true);
  const contacts: Touch<PhysicsBody>[] = [];
  const touched = body.getCollisionObservable().add((e) => {
    if (e.point) contacts.push({ body: e.collidedAgainst, point: { x: e.point.x, y: e.point.y, z: e.point.z } });
  });
  const cleared = scene.onBeforePhysicsObservable.add(() => {
    contacts.length = 0;
  });
  const puck: Puck = createPuck(body, { mass: ELF.mass, radius: ELF.radius, grip: ELF.grip, airGrip: ELF.airGrip });
  let facing = 0;
  let holding: Load | undefined;
  let grip: LockConstraint | undefined;
  let [jumped, airborne] = [false, false];

  const release = () => {
    grip?.dispose();
    [grip, holding] = [undefined, undefined];
  };
  const pickUp = (load: Load) => {
    const lift = ELF.overhead + load.size / 2;
    // Up onto its head: placed there, then held by a weld (its weight now presses down through the elf).
    load.node.position.set(mesh.position.x, mesh.position.y + lift, mesh.position.z);
    load.node.rotationQuaternion = Quaternion.Identity();
    const v = puck.velocity;
    load.body.setLinearVelocity(new Vector3(v.x, v.y, v.z));
    load.body.setAngularVelocity(Vector3.Zero());
    load.body.disablePreStep = false;
    scene.onAfterPhysicsObservable.addOnce(() => (load.body.disablePreStep = true));
    grip = new LockConstraint(new Vector3(0, lift, 0), Vector3.Zero(), Vector3.Up(), Vector3.Up(), scene);
    body.addConstraint(load.body, grip);
    holding = load;
  };
  const toss = (moving: boolean) => {
    const load = holding!;
    release();
    const v = puck.velocity;
    const { forward, up } = moving ? ELF.toss : ELF.set;
    load.body.setLinearVelocity(new Vector3(v.x + Math.sin(facing) * forward, up, v.z + Math.cos(facing) * forward));
  };

  return {
    mesh,
    body,
    get facing() {
      return facing;
    },
    get grounded() {
      return puck.grounded;
    },
    get holding() {
      return holding;
    },
    act(input, loads) {
      if (holding?.gone) release();
      facing = faceOf(input.x, input.z, facing);
      puck.walk(input.x * ELF.speed, input.z * ELF.speed);
      // A held jump jumps again each time it lands; a press jumps once.
      if (jumped && !puck.grounded) airborne = true;
      if (!input.jump || (airborne && puck.grounded)) [jumped, airborne] = [false, false];
      if (input.jump && puck.grounded && !jumped) {
        jumped = true;
        puck.rise(ELF.jump);
      }
      if (!input.grab) return;
      if (holding) return toss(Math.hypot(input.x, input.z) > 0.2);
      const free = loads.filter((l) => !l.gone);
      const i = nearestLiftable(
        mesh.position,
        free.map((l) => ({ x: l.node.position.x, y: l.node.position.y, z: l.node.position.z, mass: l.mass })),
      );
      if (i >= 0) pickUp(free[i]!);
    },
    observe() {
      puck.observe(contacts, mesh.position.y);
    },
    release,
    dispose() {
      release();
      touched.remove();
      cleared.remove();
      aggregate.dispose();
      mesh.dispose();
    },
  };
}
