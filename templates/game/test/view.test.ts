import { Vector3 } from "@babylonjs/core";
import { createFixedStepper } from "@g/core";
import { createGameLoop } from "@g/render";
import { TEST_STEP_MS, createHeadlessScene } from "@g/testing";
import { describe, expect, it } from "vitest";
import { createWorld } from "../src/sim/world";
import { statusText } from "../src/view/hud";
import { createKeyboardInput } from "../src/view/keyboard";
import { createView } from "../src/view/view";

const key = (type: string, k: string) => Object.assign(new Event(type), { key: k });

describe("keyboard input", () => {
  it("maps arrows and WASD to axes, and sums opposite keys to zero", () => {
    const target = new EventTarget();
    const kb = createKeyboardInput(target);
    expect(kb.read()).toEqual({ x: 0, z: 0 });
    target.dispatchEvent(key("keydown", "ArrowRight"));
    target.dispatchEvent(key("keydown", "W"));
    expect(kb.read()).toEqual({ x: 1, z: 1 });
    target.dispatchEvent(key("keydown", "a"));
    expect(kb.read()).toEqual({ x: 0, z: 1 });
    target.dispatchEvent(key("keyup", "w"));
    target.dispatchEvent(key("keydown", "Shift"));
    expect(kb.read()).toEqual({ x: 0, z: 0 });
    kb.dispose();
  });

  it("releases everything on blur, and stops listening after dispose", () => {
    const target = new EventTarget();
    const kb = createKeyboardInput(target);
    target.dispatchEvent(key("keydown", "s"));
    target.dispatchEvent(new Event("blur"));
    expect(kb.read()).toEqual({ x: 0, z: 0 });
    kb.dispose();
    target.dispatchEvent(key("keydown", "ArrowDown"));
    expect(kb.read()).toEqual({ x: 0, z: 0 });
  });
});

describe("hud", () => {
  it.each(["playing", "won", "lost"] as const)("has a status line for %s", (phase) => {
    expect(statusText(phase)).toMatch(/\w/);
  });
});

describe("smoke: the whole game renders headless", () => {
  it("dresses the world, follows the ball and runs frames through the game loop", async () => {
    const { scene, physics, dispose } = await createHeadlessScene();
    const view = createView(scene);
    const world = createWorld(scene, physics, { seed: 1 });
    view.dress(world);
    expect(world.ball.material?.name).toBe("ball");
    expect(view.camera.lockedTarget).toBe(world.ball);

    const loop = createGameLoop({
      scene,
      stepper: createFixedStepper({ stepMs: TEST_STEP_MS }),
      step: (tick) => world.step(tick, { x: 0, z: 1 }),
    });
    for (let i = 0; i < 30; i++) loop.frame(TEST_STEP_MS);
    expect(world.ball.position.z).toBeGreaterThan(-4);
    expect(scene.activeCamera).toBe(view.camera);
    expect(view.camera.target).toEqual(expect.any(Vector3));
    dispose();
  });
});
