import {
  type AbstractMesh,
  FreeCamera,
  MeshBuilder,
  NullEngine,
  PhysicsAggregate,
  PhysicsShapeType,
  Scene,
  Vector3,
} from "@babylonjs/core";
import { createFixedStepper, createRng } from "@g/core";
import { afterEach, beforeAll, describe, expect, it } from "vitest";
import { type FixedStepPhysics, type Rapier, enablePhysics, initPhysics } from "../src";

const STEP_MS = 1000 / 60;
let rapier: Rapier;
const engines: NullEngine[] = [];

beforeAll(async () => {
  rapier = await initPhysics();
});

afterEach(() => {
  for (const engine of engines.splice(0)) engine.dispose();
});

/** A headless scene with the plugin enabled. */
function headless(gravity?: Vector3) {
  const engine = new NullEngine();
  engines.push(engine);
  const scene = new Scene(engine);
  const physics = enablePhysics(scene, rapier, { stepMs: STEP_MS, gravity });
  return { engine, scene, physics };
}

function addGround(scene: Scene) {
  const ground = MeshBuilder.CreateBox("ground", { width: 40, height: 1, depth: 40 }, scene);
  new PhysicsAggregate(ground, PhysicsShapeType.BOX, { mass: 0 }, scene);
  return ground;
}

function addBall(scene: Scene, name: string, position: Vector3, diameter = 1, restitution = 0) {
  const ball = MeshBuilder.CreateSphere(name, { diameter }, scene);
  ball.position.copyFrom(position);
  new PhysicsAggregate(ball, PhysicsShapeType.SPHERE, { mass: 1, restitution }, scene);
  return ball;
}

const steps = (physics: FixedStepPhysics, n: number) => {
  for (let i = 0; i < n; i++) physics.step();
};

const pose = (meshes: AbstractMesh[]) =>
  meshes.map((m) => [m.position.asArray(), (m.rotationQuaternion?.asArray() ?? [])]);

describe("initPhysics", () => {
  it("loads Rapier through the plugin once and returns the same module", async () => {
    expect(await initPhysics()).toBe(rapier);
    expect(typeof rapier.World).toBe("function");
  });
});

describe("enablePhysics", () => {
  it("installs the plugin with one sim tick as the timestep", () => {
    const { scene, physics } = headless();
    expect(scene.getPhysicsEngine()).toBe(physics.engine);
    expect(physics.engine.getPhysicsPlugin()).toBe(physics.plugin);
    expect(physics.engine.getTimeStep()).toBeCloseTo(STEP_MS / 1000);
    expect(physics.stepMs).toBe(STEP_MS);
  });

  it("drops a ball onto the ground, where it comes to rest", () => {
    const { scene, physics } = headless();
    addGround(scene);
    const ball = addBall(scene, "ball", new Vector3(0, 5, 0));
    steps(physics, 240);
    expect(ball.position.y).toBeCloseTo(1.0, 1); // ground top at 0.5 + radius 0.5
  });

  it("uses custom gravity", () => {
    const { scene, physics } = headless(new Vector3(0, 0, 0));
    const ball = addBall(scene, "ball", new Vector3(0, 5, 0));
    steps(physics, 60);
    expect(ball.position.y).toBeCloseTo(5, 5);
  });

  it("never steps physics from scene.render(): only step() moves bodies", () => {
    const { scene, physics } = headless();
    new FreeCamera("camera", new Vector3(0, 5, -10), scene); // render() needs a camera
    const ball = addBall(scene, "ball", new Vector3(0, 5, 0));
    for (let i = 0; i < 30; i++) scene.render();
    expect(ball.position.y).toBe(5);
    physics.step();
    expect(ball.position.y).toBeLessThan(5);
  });

  it("fires Babylon's before/after physics observables once per tick", () => {
    const { scene, physics } = headless();
    let before = 0;
    let after = 0;
    scene.onBeforePhysicsObservable.add(() => before++);
    scene.onAfterPhysicsObservable.add(() => after++);
    steps(physics, 7);
    expect([before, after]).toEqual([7, 7]);
  });

  it.each([0, -1, Number.NaN, Number.POSITIVE_INFINITY])("rejects stepMs %s", (stepMs) => {
    const engine = new NullEngine();
    engines.push(engine);
    expect(() => enablePhysics(new Scene(engine), rapier, { stepMs })).toThrow(RangeError);
  });
});

describe("fixed-step determinism (pri-t6n2ecr)", () => {
  /** A seeded pile of balls on the ground, stepped by the @g/core stepper fed with `frames`. */
  function run(seed: number, frames: readonly number[]) {
    const { scene, physics } = headless();
    addGround(scene);
    const rng = createRng(seed);
    const balls = Array.from({ length: 20 }, (_, i) =>
      addBall(
        scene,
        `ball${i}`,
        new Vector3(rng.range(-3, 3), rng.range(2, 12), rng.range(-3, 3)),
        rng.range(0.4, 1.2),
        rng.range(0, 0.8),
      ),
    );
    const start = pose(balls);
    const stepper = createFixedStepper({ stepMs: STEP_MS, maxStepsPerAdvance: 100 });
    for (const ms of frames) stepper.advance(ms, () => physics.step());
    const end = pose(balls);
    // Guard: identical results only mean something if the simulation actually ran.
    expect(end).not.toEqual(start);
    return { ticks: stepper.tick, pose: end };
  }

  const ragged = Array.from({ length: 200 }, (_, i) => [7, 16, 33, 9, 21][i % 5] as number);

  it("gives identical body transforms for the same seed", () => {
    const a = run(2026, ragged);
    const b = run(2026, ragged);
    expect(a.ticks).toBeGreaterThan(200);
    expect(a).toEqual(b);
  });

  it("gives identical results at 30 fps and 60 fps for the same elapsed time", () => {
    const at60 = run(7, Array.from({ length: 120 }, () => 1000 / 60));
    const at30 = run(7, Array.from({ length: 60 }, () => 1000 / 30));
    expect(at30.ticks).toBe(at60.ticks);
    expect(at30.pose).toEqual(at60.pose);
  });

  it("diverges for a different seed", () => {
    expect(run(1, ragged).pose).not.toEqual(run(2, ragged).pose);
  });
});
