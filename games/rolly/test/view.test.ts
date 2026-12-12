import { createFixedStepper } from "@g/core";
import { allowRawCubeTextures } from "@g/materials/testing";
import { createGameLoop } from "@g/render";
import { TEST_STEP_MS, createHeadlessScene, keyEvent as key } from "@g/testing";
import { screenToWorld } from "@g/shell";
import { describe, expect, it } from "vitest";
import { LEVELS } from "../src/sim/levels";
import { createWorld } from "../src/sim/world";
import { levelForKey } from "../src/view/levelKeys";
import { type ProgressStore, createProgress } from "../src/view/progress";
import { combineInput } from "../src/view/controls";
import { formatTime, hudText } from "../src/view/hud";
import { createKeyboardInput } from "../src/view/keyboard";
import { CAMERA_ALPHA, createView } from "../src/view/view";


describe("keyboard input", () => {
  it("maps arrows and WASD to screen axes and Space to jump, summing opposite keys to zero", () => {
    const target = new EventTarget();
    const kb = createKeyboardInput(target);
    expect(kb.read()).toEqual({ x: 0, z: 0, jump: false });
    target.dispatchEvent(key("keydown", "ArrowRight"));
    target.dispatchEvent(key("keydown", "W"));
    const space = key("keydown", " ");
    target.dispatchEvent(space);
    expect(space.defaultPrevented).toBe(true);
    expect(kb.read()).toEqual({ x: 1, z: 1, jump: true });
    target.dispatchEvent(key("keydown", "a"));
    target.dispatchEvent(key("keyup", " "));
    expect(kb.read()).toEqual({ x: 0, z: 1, jump: false });
    target.dispatchEvent(key("keyup", "w"));
    const shift = key("keydown", "Shift");
    target.dispatchEvent(shift);
    expect(shift.defaultPrevented).toBe(false);
    expect(kb.read()).toEqual({ x: 0, z: 0, jump: false });
    kb.dispose();
  });

  it("releases everything on blur, and stops listening after dispose", () => {
    const target = new EventTarget();
    const kb = createKeyboardInput(target);
    target.dispatchEvent(key("keydown", "s"));
    target.dispatchEvent(new Event("blur"));
    expect(kb.read()).toEqual({ x: 0, z: 0, jump: false });
    kb.dispose();
    target.dispatchEvent(key("keydown", "ArrowDown"));
    expect(kb.read()).toEqual({ x: 0, z: 0, jump: false });
  });
});

describe("screenToWorld", () => {
  const h = Math.SQRT1_2;
  it("pushes away from the isometric camera on up, and to screen-right on right", () => {
    expect(screenToWorld({ x: 0, z: 1, jump: false }, CAMERA_ALPHA)).toEqual({ x: Math.round(h * 1e9) / 1e9, z: Math.round(h * 1e9) / 1e9, jump: false });
    const right = screenToWorld({ x: 1, z: 0, jump: true }, CAMERA_ALPHA);
    expect(right.x).toBeCloseTo(h);
    expect(right.z).toBeCloseTo(-h);
    expect(right.jump).toBe(true);
  });

  it("is the identity for a camera looking north", () => {
    expect(screenToWorld({ x: 1, z: 1, jump: false }, -Math.PI / 2)).toEqual({ x: 1, z: 1, jump: false });
  });
});

describe("combineInput", () => {
  const keys = { x: 0, z: 0, jump: false };
  it("is the keyboard alone on a desktop", () => {
    expect(combineInput({ x: 0, z: 1, jump: true }, undefined, -Math.PI / 2)).toEqual({ x: 0, z: 1, jump: true });
  });

  it("adds tilt in world axes and the lift/tap jump on a phone", () => {
    const input = combineInput(keys, { tilt: { x: 0, y: 0.3 }, jump: true }, -Math.PI / 2);
    expect(input).toEqual({ x: 0, z: 0, jump: true, tilt: { x: 0, z: 0.3 } });
    expect(combineInput(keys, { tilt: { x: 0, y: 0 }, jump: false }, -Math.PI / 2)).toEqual(keys);
  });
});

describe("hud", () => {
  it("formats times", () => {
    expect(formatTime(0)).toBe("0.00");
    expect(formatTime(90)).toBe("1.50");
    expect(formatTime(60 * 62.35)).toBe("1:02.35");
  });

  it("shows the level, coins, time and best, with help before the first move", () => {
    const base = { level: 0, levelName: "Steps", levelCount: 3, coinsLeft: 4, coinCount: 12, timeTicks: 600, best: undefined, controls: "keys" as const };
    expect(hudText({ ...base, phase: "ready" })).toEqual([
      "Level 1: Steps. Collect every coin! Arrows/WASD to roll, Space to jump, Esc to pause",
      "Level 1/3 Steps · coins 8/12 · 10.00 · best –",
    ]);
    expect(hudText({ ...base, phase: "playing", best: 1200 })).toEqual(["", "Level 1/3 Steps · coins 8/12 · 10.00 · best 20.00"]);
    expect(hudText({ ...base, phase: "won" })[0]).toBe("");
    expect(hudText({ ...base, phase: "ready", controls: "tilt" })[0]).toMatch(/Tilt to roll, lift the phone or tap to jump$/);
  });
});

describe("level keys", () => {
  const at = { current: 1, phase: "playing" as const, unlocked: 2 };
  it("restarts with R, in either case", () => {
    expect(levelForKey("r", at)).toBe(1);
    expect(levelForKey("R", at)).toBe(1);
  });

  it("goes on with Enter only after a win, and only to an unlocked level", () => {
    expect(levelForKey("Enter", { ...at, current: 0, phase: "won" })).toBe(1);
    expect(levelForKey("Enter", { ...at, current: 0 })).toBeUndefined();
    expect(levelForKey("Enter", { ...at, phase: "won" })).toBeUndefined();
  });

  it("picks unlocked levels with number keys and ignores other keys", () => {
    expect(levelForKey("1", at)).toBe(0);
    expect(levelForKey("2", at)).toBe(1);
    expect(levelForKey("3", at)).toBeUndefined();
    expect(levelForKey("x", at)).toBeUndefined();
  });
});

describe("progress", () => {
  const memory = (initial: Record<string, string> = {}) => {
    const saved = { ...initial };
    const store: ProgressStore = { getItem: (k) => saved[k] ?? null, setItem: (k, v) => void (saved[k] = v) };
    return { store, saved };
  };

  it("starts with level 1 unlocked and no bests", () => {
    const progress = createProgress(memory().store, 3);
    expect(progress.unlocked).toBe(1);
    expect(progress.best(0)).toBeUndefined();
  });

  it("unlocks the next level on a finish and saves only faster times, per level", () => {
    const { store, saved } = memory();
    const progress = createProgress(store, 3);
    expect(progress.finish(0, 900)).toBe(true);
    expect(progress.unlocked).toBe(2);
    expect(progress.finish(0, 950)).toBe(false);
    expect(progress.finish(0, 800)).toBe(true);
    expect(progress.best(0)).toBe(800);
    expect(progress.best(1)).toBeUndefined();
    expect(saved).toEqual({ "rolly:unlocked": "2", "rolly:best-ticks:0": "800" });
    const reloaded = createProgress(store, 3);
    expect([reloaded.unlocked, reloaded.best(0)]).toEqual([2, 800]);
  });

  it("never unlocks past the last level, or below what's unlocked", () => {
    const progress = createProgress(memory({ "rolly:unlocked": "9" }).store, 3);
    expect(progress.unlocked).toBe(3);
    progress.finish(2, 100);
    progress.finish(0, 100);
    expect(progress.unlocked).toBe(3);
  });

  it("ignores junk and keeps working without storage or when it throws", () => {
    expect(createProgress(memory({ "rolly:unlocked": "junk", "rolly:best-ticks:0": "-5" }).store, 3).best(0)).toBeUndefined();
    const none = createProgress(undefined, 3);
    expect(none.finish(0, 500)).toBe(true);
    expect(none.best(0)).toBe(500);
    const broken: ProgressStore = {
      getItem: () => {
        throw new Error("blocked");
      },
      setItem: () => {
        throw new Error("full");
      },
    };
    const progress = createProgress(broken, 3);
    expect(progress.unlocked).toBe(1);
    expect(progress.finish(0, 700)).toBe(true);
    expect([progress.unlocked, progress.best(0)]).toEqual([2, 700]);
  });
});

describe("smoke: the whole game renders headless", () => {
  it("dresses the world, follows the ball, spins coins and runs frames through the game loop", async () => {
    const { scene, physics, dispose } = await createHeadlessScene();
    allowRawCubeTextures(scene.getEngine() as Parameters<typeof allowRawCubeTextures>[0]);
    const view = createView(scene, { skySize: 8 });
    expect(scene.getMeshByName("materials.skybox")).not.toBeNull(); // the twilight sky is the backdrop (iss-7ac2kge)
    const world = createWorld(scene, physics, { level: LEVELS.at(-1)! });
    view.dress(world);
    expect(world.ball.material?.name).toBe("ball");
    expect(world.coins[0]!.mesh.material?.name).toBe("coin");
    expect(world.terrain.material?.name).toBe("terrain");
    expect((world.terrain.material as unknown as { specularColor: { r: number } }).specularColor.r).toBe(0); // matte
    expect(world.terrain.getVerticesData("color")).toHaveLength((world.terrain.getTotalVertices()) * 4);
    expect(view.camera.lockedTarget).toBe(world.ball);
    view.zoomTo(6);
    expect(view.camera.radius).toBe(6);

    // M cycles the developer view of the mesh, and a restart keeps it.
    const colorsOf = (w: typeof world) => Array.from(w.terrain.getVerticesData("color")!.slice(0, 8));
    const played = colorsOf(world);
    expect(view.inspect(world)).toBe("wireframe");
    expect(world.terrain.material?.wireframe).toBe(true);
    expect(view.inspect(world)).toBe("normals");
    expect(world.terrain.material?.name).toBe("terrain-normals");
    expect(colorsOf(world)).not.toEqual(played);
    const again = createWorld(scene, physics, { level: LEVELS[0]! });
    view.dress(again);
    expect(again.terrain.material?.name).toBe("terrain-normals");
    again.dispose();
    expect(view.inspect(world)).toBe("off");
    expect(world.terrain.material?.name).toBe("terrain");
    expect(world.terrain.material?.wireframe).toBe(false);
    expect(colorsOf(world)).toEqual(played);

    const startZ = world.ball.position.z;
    const loop = createGameLoop({
      scene,
      stepper: createFixedStepper({ stepMs: TEST_STEP_MS }),
      step: (tick) => world.step(tick, screenToWorld({ x: 0, z: 1, jump: false }, CAMERA_ALPHA)),
      onFrame: ({ steps }) => view.animate(world, steps * TEST_STEP_MS),
    });
    const spin = world.coins[0]!.mesh.rotation.y;
    for (let i = 0; i < 30; i++) loop.frame(TEST_STEP_MS);
    expect(world.ball.position.z).toBeGreaterThan(startZ);
    expect(world.coins[0]!.mesh.rotation.y).toBeGreaterThan(spin);
    expect(scene.activeCamera).toBe(view.camera);
    view.fit(0.5);
    expect(view.camera.fovMode).toBe(1); // horizontal fixed: the island's width fits a tall phone screen
    view.fit(1.6);
    expect(view.camera.fovMode).toBe(0);
    world.dispose();
    dispose();
  });
});
