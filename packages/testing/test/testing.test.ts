import { MeshBuilder, PhysicsAggregate, PhysicsShapeType, TransformNode, Vector3 } from "@babylonjs/core";
import { createRng } from "@g/core";
import { describe, expect, it } from "vitest";
import { TEST_STEP_MS, assertDeterministic, createHeadlessScene, poseOf, runTicks, scriptInputs } from "../src";

/**
 * A tiny example sim, as a game would write it: a seeded ball on the ground
 * that gets pushed when the input says so.
 */
async function pushBallSim(seed: number, pushes: Record<number, { push: boolean }>) {
  const { scene, physics, dispose } = await createHeadlessScene();
  const rng = createRng(seed);
  const ground = MeshBuilder.CreateBox("ground", { width: 40, height: 1, depth: 40 }, scene);
  new PhysicsAggregate(ground, PhysicsShapeType.BOX, { mass: 0 }, scene);
  const ball = MeshBuilder.CreateSphere("ball", { diameter: 1 }, scene);
  ball.position.set(rng.range(-2, 2), 1, rng.range(-2, 2));
  const body = new PhysicsAggregate(ball, PhysicsShapeType.SPHERE, { mass: 1 }, scene).body;

  const start = poseOf([ball]);
  runTicks(
    180,
    (_tick, input) => {
      if (input.push) body.applyImpulse(new Vector3(rng.range(1, 3), 0, 0), ball.position);
      physics.step();
    },
    scriptInputs({ push: false }, pushes),
  );
  const end = poseOf([ball]);
  dispose();
  return { start, end };
}

describe("createHeadlessScene", () => {
  it("gives a NullEngine scene with physics stepping at 60 ticks per second by default", async () => {
    const { engine, scene, physics, dispose } = await createHeadlessScene();
    expect(engine.constructor.name).toBe("NullEngine");
    expect(scene.getPhysicsEngine()).toBe(physics.engine);
    expect(physics.stepMs).toBe(TEST_STEP_MS);
    dispose();
  });

  it("passes stepMs and gravity through", async () => {
    const { scene, physics, dispose } = await createHeadlessScene({ stepMs: 10, gravity: new Vector3(0, 0, 0) });
    expect(physics.stepMs).toBe(10);
    const ball = MeshBuilder.CreateSphere("ball", { diameter: 1 }, scene);
    ball.position.y = 3;
    new PhysicsAggregate(ball, PhysicsShapeType.SPHERE, { mass: 1 }, scene);
    runTicks(30, () => physics.step());
    expect(ball.position.y).toBeCloseTo(3, 5);
    dispose();
  });

  it("disposes the scene and engine", async () => {
    const { scene, dispose } = await createHeadlessScene();
    dispose();
    expect(scene.isDisposed).toBe(true);
  });
});

describe("scriptInputs and runTicks", () => {
  it("gives each tick its scripted input, idle otherwise", () => {
    const seen: string[] = [];
    const next = runTicks(4, (tick, input) => seen.push(`${tick}:${input}`), scriptInputs("idle", { 0: "jump", 2: "fire" }));
    expect(seen).toEqual(["0:jump", "1:idle", "2:fire", "3:idle"]);
    expect(next).toBe(4);
  });

  it("chains runs from a start tick", () => {
    const seen: number[] = [];
    const next = runTicks(2, (tick) => seen.push(tick), undefined, 10);
    expect(seen).toEqual([10, 11]);
    expect(next).toBe(12);
  });

  it("runs zero ticks for count 0", () => {
    expect(runTicks(0, () => expect.unreachable())).toBe(0);
  });

  it.each([-1, 1.5, Number.NaN])("rejects count %s", (count) => {
    expect(() => runTicks(count, () => {})).toThrow(RangeError);
  });
});

describe("poseOf", () => {
  it("snapshots name, exact position and quaternion", async () => {
    const { scene, dispose } = await createHeadlessScene();
    const plain = new TransformNode("plain", scene);
    plain.position.set(1, 2, 3);
    const box = MeshBuilder.CreateBox("box", {}, scene);
    new PhysicsAggregate(box, PhysicsShapeType.BOX, { mass: 1 }, scene);
    expect(poseOf([plain, box])).toEqual([
      { name: "plain", position: [1, 2, 3], rotation: null },
      { name: "box", position: [0, 0, 0], rotation: [0, 0, 0, 1] },
    ]);
    dispose();
  });
});

describe("assertDeterministic", () => {
  it("passes a deterministic sim with scripted input, and returns the first result", async () => {
    const result = await assertDeterministic(
      async (seed) => {
        const { start, end } = await pushBallSim(seed, { 20: { push: true }, 90: { push: true } });
        expect(end).not.toEqual(start); // guard: the sim actually ran
        return end;
      },
      { seed: 1, otherSeed: 2 },
    );
    expect(result[0]?.name).toBe("ball");
  });

  it("accepts a synchronous run", async () => {
    await expect(assertDeterministic((seed) => createRng(seed).next(), { seed: 5, otherSeed: 6 })).resolves.toBeTypeOf(
      "number",
    );
  });

  it("rejects a sim that gives different results for the same seed", async () => {
    let calls = 0;
    const leaky = (seed: number) => seed + calls++; // hidden state leaks between runs
    await expect(assertDeterministic(leaky, { seed: 1 })).rejects.toThrow(/not deterministic/);
  });

  it("rejects when a different seed changes nothing", async () => {
    const ignoresSeed = () => 42;
    await expect(assertDeterministic(ignoresSeed, { seed: 1, otherSeed: 2 })).rejects.toThrow(/seed is not reaching/);
  });

  it("catches scripted input that differs between runs", async () => {
    let run = 0;
    const flaky = async (seed: number) => {
      run += 1;
      return (await pushBallSim(seed, run === 1 ? { 20: { push: true } } : { 21: { push: true } })).end;
    };
    await expect(assertDeterministic(flaky, { seed: 3 })).rejects.toThrow(/not deterministic/);
  });
});
