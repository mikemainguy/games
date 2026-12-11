import { FreeCamera, MeshBuilder, PhysicsAggregate, PhysicsShapeType, Vector3 } from "@babylonjs/core";
import { createFixedStepper } from "@g/core";
import { TEST_STEP_MS, createHeadlessScene } from "@g/testing";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createGameLoop } from "../src";

const cleanups: Array<() => void> = [];
afterEach(() => {
  for (const cleanup of cleanups.splice(0)) cleanup();
  vi.unstubAllGlobals();
});

/** A headless scene with a camera (render needs one), a loop, and counters. */
async function setup() {
  const headless = await createHeadlessScene();
  cleanups.push(headless.dispose);
  const { scene, physics } = headless;
  new FreeCamera("camera", new Vector3(0, 5, -10), scene);
  const ball = MeshBuilder.CreateSphere("ball", { diameter: 1 }, scene);
  ball.position.y = 10;
  new PhysicsAggregate(ball, PhysicsShapeType.SPHERE, { mass: 1 }, scene);

  const ticks: number[] = [];
  let renders = 0;
  scene.onAfterRenderObservable.add(() => renders++);
  const stepper = createFixedStepper({ stepMs: TEST_STEP_MS });
  const onFrame = vi.fn();
  const loop = createGameLoop({
    scene,
    stepper,
    step: (tick) => {
      ticks.push(tick);
      physics.step();
    },
    onFrame,
  });
  cleanups.push(() => loop.stop());
  return { scene, ball, loop, ticks, onFrame, renders: () => renders };
}

describe("createGameLoop frame()", () => {
  it("runs the ticks owed for the elapsed time, then renders once", async () => {
    const { loop, ticks, renders } = await setup();
    const result = loop.frame(TEST_STEP_MS * 2.5);
    expect(ticks).toEqual([0, 1]);
    expect(result.steps).toBe(2);
    expect(result.alpha).toBeCloseTo(0.5);
    expect(renders()).toBe(1);
  });

  it("renders every frame even when no tick is due", async () => {
    const { loop, ticks, renders } = await setup();
    loop.frame(1);
    loop.frame(1);
    expect(ticks).toEqual([]);
    expect(renders()).toBe(2);
  });

  it("passes each frame's step result to onFrame", async () => {
    const { loop, onFrame } = await setup();
    const result = loop.frame(TEST_STEP_MS);
    expect(onFrame).toHaveBeenCalledWith(result);
  });

  it("moves physics by elapsed time, not by frame count", async () => {
    const fast = await setup();
    const slow = await setup();
    for (let i = 0; i < 60; i++) fast.loop.frame(1000 / 60); // 60 fps for 1 s
    for (let i = 0; i < 30; i++) slow.loop.frame(1000 / 30); // 30 fps for 1 s
    expect(slow.ticks.length).toBe(fast.ticks.length);
    expect(slow.ball.position.asArray()).toEqual(fast.ball.position.asArray());
    expect(fast.ball.position.y).toBeLessThan(10);
  });
});

describe("createGameLoop start()/stop()", () => {
  it("drives frames from Babylon's render loop until stopped", async () => {
    const { loop, renders } = await setup();
    loop.start();
    loop.start(); // starting twice is harmless
    expect(loop.running).toBe(true);
    await vi.waitFor(() => expect(renders()).toBeGreaterThan(2), { timeout: 2000 });
    loop.stop();
    loop.stop(); // stopping twice is harmless
    expect(loop.running).toBe(false);
    const stoppedAt = renders();
    await new Promise((resolve) => setTimeout(resolve, 100));
    expect(renders()).toBe(stoppedAt);
  });

  it("resizes the engine with the window while running, and unhooks on stop", async () => {
    const listeners = new Map<string, () => void>();
    vi.stubGlobal("window", {
      addEventListener: (type: string, fn: () => void) => listeners.set(type, fn),
      removeEventListener: (type: string, fn: () => void) => listeners.get(type) === fn && listeners.delete(type),
    });
    const { scene, loop } = await setup();
    const resize = vi.spyOn(scene.getEngine(), "resize");
    loop.start();
    listeners.get("resize")?.();
    expect(resize).toHaveBeenCalledTimes(1);
    loop.stop();
    expect(listeners.has("resize")).toBe(false);
  });
});
