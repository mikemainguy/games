import { type Mesh, MeshBuilder, PhysicsAggregate, PhysicsShapeType, type Scene, Vector3 } from "@babylonjs/core";
import { type EventBus, createEventBus, createRng, createStateMachine } from "@g/core";
import type { FixedStepPhysics } from "@g/physics";
import { type Input, clampInput } from "./input";
import { hasFallen, isOnPad } from "./rules";

export type Phase = "playing" | "won" | "lost";

export interface WorldEvents {
  won: { tick: number };
  lost: { tick: number };
}

export interface WorldOptions {
  seed: number;
}

export interface World {
  readonly ball: Mesh;
  readonly pad: Mesh;
  readonly platform: Mesh;
  readonly phase: Phase;
  readonly events: EventBus<WorldEvents>;
  /** One sim tick: apply input, step physics, then apply the rules. */
  step(tick: number, input: Input): void;
  /** Removes this world's meshes and bodies from the scene, e.g. before a restart. */
  dispose(): void;
}

export const PLATFORM_SIZE = 12;
export const PAD_RADIUS = 1;
/** Impulse per tick at full input. Tuned so crossing the platform takes about two seconds. */
export const PUSH = 0.12;

/** Builds the level from the seed: platform, ball on the near side, pad on the far side. */
export function createWorld(scene: Scene, physics: FixedStepPhysics, { seed }: WorldOptions): World {
  const rng = createRng(seed);
  const half = PLATFORM_SIZE / 2 - 2;

  const platform = MeshBuilder.CreateBox("platform", { width: PLATFORM_SIZE, height: 1, depth: PLATFORM_SIZE }, scene);
  platform.position.y = -0.5;
  const platformBody = new PhysicsAggregate(platform, PhysicsShapeType.BOX, { mass: 0, friction: 0.8 }, scene);

  const pad = MeshBuilder.CreateCylinder("pad", { diameter: PAD_RADIUS * 2, height: 0.05 }, scene);
  pad.position.set(rng.range(-half, half), 0.03, half);

  const ball = MeshBuilder.CreateSphere("ball", { diameter: 1 }, scene);
  ball.position.set(rng.range(-half, half), 0.5, -half);
  const ballBody = new PhysicsAggregate(ball, PhysicsShapeType.SPHERE, { mass: 1, friction: 0.8 }, scene);
  ballBody.body.setAngularDamping(0.5);

  const events = createEventBus<WorldEvents>();
  let currentTick = 0;
  const phase = createStateMachine<Phase, "reachPad" | "fall">({
    initial: "playing",
    transitions: { playing: { reachPad: "won", fall: "lost" }, won: {}, lost: {} },
    onTransition: ({ to }) => events.emit(to === "won" ? "won" : "lost", { tick: currentTick }),
  });

  return {
    ball,
    pad,
    platform,
    events,
    get phase() {
      return phase.state;
    },
    step(tick, rawInput) {
      currentTick = tick;
      if (phase.state === "playing") {
        const input = clampInput(rawInput);
        if (input.x !== 0 || input.z !== 0) {
          ballBody.body.applyImpulse(new Vector3(input.x * PUSH, 0, input.z * PUSH), ball.position);
        }
      }
      physics.step();
      if (phase.state !== "playing") return;
      const p = ball.position;
      if (hasFallen(p.y)) phase.send("fall");
      else if (isOnPad(p, pad.position, PAD_RADIUS)) phase.send("reachPad");
    },
    dispose() {
      ballBody.dispose();
      platformBody.dispose();
      for (const mesh of [ball, pad, platform]) mesh.dispose();
    },
  };
}
