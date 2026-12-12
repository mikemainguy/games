import { createFixedStepper } from "@g/core";
import { allowRawCubeTextures } from "@g/materials/testing";
import { createGameLoop } from "@g/render";
import { TEST_STEP_MS, createHeadlessScene } from "@g/testing";
import { describe, expect, it } from "vitest";
import { DROPPER_SPEED } from "../src/sim/rules";
import { createWorld } from "../src/sim/world";
import { formatHeight, hudText } from "../src/view/hud";
import { createKeyboardInput } from "../src/view/keyboard";
import { BEST_KEY, createProgress } from "../src/view/progress";
import { canTogglePause, isPauseKey, isRunning, overSummary, overlayFor } from "../src/view/screens";
import { combineInputs, createPointerInput } from "../src/view/touch";
import { seedFromUrl } from "../src/view/tuning";
import { VIEW_STEP } from "../src/view/controls";
import { CAMERA_RADIUS, HANGING_VISIBILITY, createView } from "../src/view/view";
import { stackCentre } from "./play";

const key = (type: string, k: string) => Object.assign(new Event(type, { cancelable: true }), { key: k });
const pointer = (type: string, x: number, y: number, pointerId = 1) => Object.assign(new Event(type), { clientX: x, clientY: y, pointerId });

describe("keyboard input", () => {
  it("maps arrows and WASD to axes, Q/E to turns and Space to drop", () => {
    const target = new EventTarget();
    const kb = createKeyboardInput(target);
    expect(kb.read()).toEqual({ x: 0, z: 0, turn: 0, drop: false });
    target.dispatchEvent(key("keydown", "ArrowRight"));
    target.dispatchEvent(key("keydown", "W"));
    target.dispatchEvent(key("keydown", "e"));
    const space = key("keydown", " ");
    target.dispatchEvent(space);
    expect(space.defaultPrevented).toBe(true);
    expect(kb.read()).toEqual({ x: 1, z: 1, turn: 1, drop: true });
    target.dispatchEvent(key("keydown", "a"));
    target.dispatchEvent(key("keydown", "q"));
    expect(kb.read()).toMatchObject({ x: 0, turn: 0 });
    target.dispatchEvent(key("keyup", "e"));
    expect(kb.read().turn).toBe(-1);
    target.dispatchEvent(key("keydown", "Shift"));
    target.dispatchEvent(new Event("blur"));
    expect(kb.read()).toEqual({ x: 0, z: 0, turn: 0, drop: false });
    kb.dispose();
    target.dispatchEvent(key("keydown", "ArrowDown"));
    expect(kb.read().z).toBe(0);
  });
});

describe("pointer input", () => {
  it("pays a drag out at the dropper's top speed, screen up as world +z", () => {
    const target = new EventTarget();
    const input = createPointerInput(target, () => 0.01);
    target.dispatchEvent(pointer("pointermove", 50, 50)); // not dragging yet
    expect(input.read()).toMatchObject({ x: 0, z: 0 });
    target.dispatchEvent(pointer("pointerdown", 100, 100));
    target.dispatchEvent(pointer("pointermove", 200, 100, 2)); // another finger: ignored
    target.dispatchEvent(pointer("pointermove", 110, 95)); // 0.1 right, 0.05 up
    const first = input.read();
    expect(first.x).toBe(1);
    expect(first.z).toBeCloseTo(0.05 / DROPPER_SPEED);
    const second = input.read();
    expect(second.x).toBeCloseTo((0.1 - DROPPER_SPEED) / DROPPER_SPEED);
    expect(second.z).toBeCloseTo(0);
    target.dispatchEvent(pointer("pointerup", 110, 95));
    target.dispatchEvent(pointer("pointermove", 300, 300));
    expect(input.read()).toMatchObject({ x: 0, z: 0 });
    input.dispose();
  });

  it("presses Turn and Drop for exactly one read", () => {
    const input = createPointerInput(new EventTarget(), () => 0.01);
    input.turn();
    input.drop();
    expect(input.read()).toMatchObject({ turn: 1, drop: true });
    expect(input.read()).toMatchObject({ turn: 0, drop: false });
  });

  it("combines keys and pointer: moves add, either presses", () => {
    expect(combineInputs({ x: 1, z: 0, turn: -1, drop: false }, { x: 0.5, z: 1, turn: 1, drop: true })).toEqual({
      x: 1.5,
      z: 1,
      turn: -1,
      drop: true,
    });
    expect(combineInputs({ x: 0, z: 0, turn: 0, drop: false }, { x: 0, z: 0, turn: 1, drop: false }).turn).toBe(1);
  });
});

describe("hud and screens", () => {
  it("shows heights in metres, and the controls for the device", () => {
    expect(formatHeight(234)).toBe("2.34 m");
    const state = { phase: "playing", height: 120, runBest: 150, best: undefined, placed: 3, nextShape: "ell", controls: "keys" } as const;
    const [status, stats] = hudText(state);
    expect(status).toMatch(/Space/);
    expect(stats).toBe("Height 1.20 m · Run best 1.50 m · Blocks 3 · Next: L block");
    expect(hudText({ ...state, controls: "touch" })[0]).toMatch(/Drag/);
    expect(hudText({ ...state, phase: "lost", best: 300 })).toEqual(["A block fell off!", expect.stringContaining("Best 3.00 m")]);
  });

  it("picks the overlay, and steps unless paused", () => {
    expect(overlayFor({ paused: false, phase: "playing" })).toBe("none");
    expect(overlayFor({ paused: true, phase: "playing" })).toBe("paused");
    expect(overlayFor({ paused: false, phase: "lost" })).toBe("over");
    expect(isRunning({ paused: false, phase: "lost" })).toBe(true);
    expect(isRunning({ paused: true, phase: "playing" })).toBe(false);
    expect(canTogglePause({ paused: false, phase: "lost" })).toBe(false);
    expect(canTogglePause({ paused: true, phase: "playing" })).toBe(true);
    expect(["Escape", "p", "P", "x"].map(isPauseKey)).toEqual([true, true, true, false]);
  });

  it("sums up a run", () => {
    expect(overSummary({ height: 250, placed: 1, best: undefined, newBest: true })).toEqual({
      title: "New best!",
      lines: ["Tower 2.50 m", "1 block placed", "Your first record!"],
    });
    expect(overSummary({ height: 250, placed: 4, best: 200, newBest: true }).lines.at(-1)).toBe("Old best 2.00 m");
    expect(overSummary({ height: 150, placed: 4, best: 200, newBest: false })).toEqual({
      title: "It toppled!",
      lines: ["Tower 1.50 m", "4 blocks placed", "Best 2.00 m"],
    });
    expect(overSummary({ height: 0, placed: 0, best: undefined, newBest: false }).lines).toHaveLength(2);
  });
});

describe("progress", () => {
  it("keeps the best height, and only a better one replaces it", () => {
    const data = new Map<string, string>();
    const store = { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v) };
    const progress = createProgress(store);
    expect(progress.best).toBeUndefined();
    expect(progress.finish(0)).toBe(false);
    expect(progress.finish(150)).toBe(true);
    expect(progress.finish(150)).toBe(false);
    expect(progress.finish(90)).toBe(false);
    expect(data.get(BEST_KEY)).toBe("150");
    expect(createProgress(store).best).toBe(150);
  });

  it("works for this page only when storage is missing or throws", () => {
    const broken = { getItem: () => { throw new Error("denied"); }, setItem: () => { throw new Error("full"); } };
    const progress = createProgress(broken);
    expect(progress.best).toBeUndefined();
    expect(progress.finish(80)).toBe(true);
    expect(progress.best).toBe(80);
    expect(createProgress(undefined).best).toBeUndefined();
  });
});

describe("seed", () => {
  it("takes ?seed= when it is a whole number, else a fresh one", () => {
    expect(seedFromUrl("?seed=42", () => 0.5)).toBe(42);
    expect(seedFromUrl("?seed=-3", () => 0.5)).toBe(2 ** 31);
    expect(seedFromUrl("", () => 0.25)).toBe(2 ** 30);
    expect(seedFromUrl("?seed=abc", () => 0)).toBe(0);
  });
});

describe("smoke: the whole game renders headless", () => {
  it("dresses the world, follows the tower and runs frames through the game loop", async () => {
    const { engine, scene, physics, dispose } = await createHeadlessScene();
    allowRawCubeTextures(engine);
    // Tiny textures: full-size generation is covered by @g/materials and is slow on CI.
    const view = createView(scene, undefined, { textureSize: 8 });
    const world = createWorld(scene, physics, { seed: 5 });
    view.dress(world);
    expect(world.platform.mesh.material?.name).toBe("platform");
    expect(world.hanging!.mesh.material?.name).toBe(world.hanging!.shape);
    expect(world.hanging!.mesh.visibility).toBe(HANGING_VISIBILITY);
    expect(scene.environmentTexture).not.toBeNull();

    const player = stackCentre();
    const loop = createGameLoop({
      scene,
      stepper: createFixedStepper({ stepMs: TEST_STEP_MS }),
      step: (tick) => world.step(tick, player(tick, world)),
      onFrame: () => view.animate(world),
    });
    for (let i = 0; i < 700; i++) loop.frame(TEST_STEP_MS);
    expect(world.placed).toBeGreaterThan(2);
    expect(world.blocks[0]!.mesh.material?.name).toBe(world.blocks[0]!.shape);
    expect(world.blocks[0]!.mesh.visibility).toBe(1);
    expect(view.camera.target.y).toBeGreaterThan(1);
    expect(view.camera.radius).toBeGreaterThan(CAMERA_RADIUS);
    expect(scene.getMeshByName("guide")!.isVisible).toBe(world.hanging !== undefined);
    expect(view.unitsPerPixel(800)).toBeGreaterThan(0);
    const alpha = view.camera.alpha;
    view.turnView(1);
    view.turnView(1);
    for (let i = 0; i < 120; i++) loop.frame(TEST_STEP_MS);
    expect(view.camera.alpha).toBe(alpha + 2 * VIEW_STEP);
    expect(scene.activeCamera).toBe(view.camera);
    dispose();
  });
});
