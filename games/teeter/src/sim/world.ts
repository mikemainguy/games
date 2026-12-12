import { type Mesh, type PhysicsBody, Quaternion, type Scene, Vector3 } from "@babylonjs/core";
import { type EventBus, createEventBus, createRng, createStateMachine } from "@g/core";
import type { FixedStepPhysics } from "@g/physics";
import { type ShapeName, createShapeBag } from "./bag";
import { createBlockMesh, makeDynamic } from "./blocks";
import { type Input, clampInput } from "./input";
import { type Platform, createPlatform } from "./platform";
import { DROP_CLEARANCE, type Point2, dropperY, hasFallen, isSettled, moveDropper, quietTicks, stackMoment, towerHeight } from "./rules";
import { SHAPES } from "./shapes";

export type Phase = "playing" | "lost";

export interface WorldEvents {
  /** A dropped block has settled; `height` is the tower's height after it, in units. */
  settled: { tick: number; height: number; placed: number };
  lost: { tick: number; best: number; placed: number };
}

export interface WorldOptions {
  seed: number;
  /** The gap between the tower's top and the bottom of the hanging block. */
  dropGap?: number;
}

export interface Block {
  readonly mesh: Mesh;
  readonly shape: ShapeName;
}

export interface World {
  readonly platform: Platform;
  /** Dropped blocks, in drop order. */
  readonly blocks: readonly Block[];
  /** The block waiting to be dropped, or undefined while the last one settles. */
  readonly hanging: Block | undefined;
  /** The shape that will hang next. */
  readonly nextShape: ShapeName;
  /** The dropper's position over the platform. */
  readonly dropper: Readonly<Point2>;
  /** The tower's height when the last block settled, and the most it has been this run, in units. */
  readonly height: number;
  readonly best: number;
  /** Blocks that have settled. */
  readonly placed: number;
  readonly phase: Phase;
  readonly events: EventBus<WorldEvents>;
  /** One sim tick: apply input, step physics, then apply the rules. */
  step(tick: number, input: Input): void;
  /** Removes this world's meshes and bodies from the scene, e.g. before a restart. */
  dispose(): void;
}

const QUARTER = Math.PI / 2;
/** The hanging block rises or sinks toward its place at most this fast, in units per tick. */
const DROPPER_CLIMB = 0.08;

interface Dropped extends Block {
  body: PhysicsBody;
}

/** Builds the platform and hangs the first block. The seed decides the order of shapes. */
export function createWorld(scene: Scene, physics: FixedStepPhysics, { seed, dropGap = DROP_CLEARANCE }: WorldOptions): World {
  const bag = createShapeBag(createRng(seed));
  const platform = createPlatform(scene);
  const blocks: Dropped[] = [];
  const events = createEventBus<WorldEvents>();
  const linear = new Vector3();
  const angular = new Vector3();

  let tick = 0;
  let nextShape = bag.next();
  let hanging: Block | undefined;
  let turns = 0;
  let dropper: Point2 = { x: 0, z: 0 };
  let hangY = 0;
  let quiet = 0;
  let sinceDrop = 0;
  let height = 0;
  let best = 0;
  let placed = 0;
  let last = { turn: 0, drop: false };

  const phase = createStateMachine<Phase, "fall">({
    initial: "playing",
    transitions: { playing: { fall: "lost" }, lost: {} },
    onTransition: () => events.emit("lost", { tick, best, placed }),
  });

  const tops = () =>
    blocks.map(({ mesh }) => {
      mesh.computeWorldMatrix(true);
      return mesh.getBoundingInfo().boundingBox.maximumWorld.y;
    });

  const hang = () => {
    const shape = nextShape;
    nextShape = bag.next();
    hanging = { shape, mesh: createBlockMesh(scene, shape, `block-${blocks.length}`) };
    hanging.mesh.rotationQuaternion = Quaternion.RotationAxis(Vector3.Up(), turns * QUARTER);
    hangY = dropperY(towerHeight(tops()) + 0.2, SHAPES[shape].halfHeight, dropGap);
    hanging.mesh.position.set(dropper.x, hangY, dropper.z);
  };

  const drop = (held: Block) => {
    blocks.push({ ...held, body: makeDynamic(held.mesh, held.shape, scene) });
    hanging = undefined;
    quiet = 0;
    sinceDrop = 0;
  };

  const settle = () => {
    const lastBody = blocks.at(-1)?.body;
    if (hanging || !lastBody) return;
    lastBody.getLinearVelocityToRef(linear);
    lastBody.getAngularVelocityToRef(angular);
    quiet = quietTicks(quiet, linear.length(), angular.length());
    sinceDrop++;
    if (!isSettled(quiet, sinceDrop)) return;
    placed++;
    height = towerHeight(tops());
    best = Math.max(best, height);
    events.emit("settled", { tick, height, placed });
    hang();
  };

  const control = (input: Input) => {
    dropper = moveDropper(dropper, input);
    if (input.turn !== 0 && input.turn !== last.turn) turns = (turns + input.turn + 4) % 4;
    if (!hanging) return;
    const spec = SHAPES[hanging.shape];
    const wanted = dropperY(towerHeight(tops()) + 0.2, spec.halfHeight, dropGap);
    hangY += Math.max(-DROPPER_CLIMB, Math.min(DROPPER_CLIMB, wanted - hangY));
    hanging.mesh.position.set(dropper.x, hangY, dropper.z);
    hanging.mesh.rotationQuaternion = Quaternion.RotationAxis(Vector3.Up(), turns * QUARTER);
    if (input.drop && !last.drop) drop(hanging);
  };

  hang();

  return {
    platform,
    get blocks() {
      return blocks;
    },
    get hanging() {
      return hanging;
    },
    get nextShape() {
      return nextShape;
    },
    get dropper() {
      return dropper;
    },
    get height() {
      return height;
    },
    get best() {
      return best;
    },
    get placed() {
      return placed;
    },
    events,
    get phase() {
      return phase.state;
    },
    step(now, rawInput) {
      tick = now;
      const input = clampInput(rawInput);
      if (phase.state === "playing") control(input);
      last = { turn: input.turn, drop: input.drop };
      platform.balance(stackMoment(blocks.map(({ mesh, shape }) => ({ mass: SHAPES[shape].mass, y: mesh.position.y }))));
      physics.step();
      if (phase.state !== "playing") return;
      if (blocks.some(({ mesh }) => hasFallen(mesh.position.y))) phase.send("fall");
      else settle();
    },
    dispose() {
      for (const { body } of blocks) body.dispose();
      for (const { mesh } of blocks) mesh.dispose();
      hanging?.mesh.dispose();
      platform.dispose();
    },
  };
}
