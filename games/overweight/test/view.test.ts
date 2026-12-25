import { createFixedStepper } from "@g/core";
import { createGameLoop } from "@g/render";
import { TEST_STEP_MS, createHeadlessScene, keyEvent as key, runTicks } from "@g/testing";
import { describe, expect, it } from "vitest";
import { IDLE } from "../src/sim/input";
import { ROOMS } from "../src/sim/rooms";
import { createWorld } from "../src/sim/world";
import { carryText, clockFace, describe as name, statusText, wonLines } from "../src/view/hud";
import { createKeyboardInput } from "../src/view/keyboard";
import { createView } from "../src/view/view";
import { fetch, go, script } from "./bot";
import { liftSolver } from "./liftPlay.test";
import { play } from "./play";
import { wrappingSolver } from "./wrappingPlay.test";

describe("keyboard input", () => {
  it("maps arrows and WASD to axes, Space to jump, and E to one grab per press", () => {
    const target = new EventTarget();
    const kb = createKeyboardInput(target);
    expect(kb.read()).toEqual(IDLE);
    target.dispatchEvent(key("keydown", "ArrowRight"));
    target.dispatchEvent(key("keydown", "W"));
    target.dispatchEvent(key("keydown", " "));
    expect(kb.read()).toEqual({ x: 1, z: 1, jump: true, grab: false });
    target.dispatchEvent(key("keydown", "e"));
    expect(kb.read().grab).toBe(true);
    expect(kb.read().grab).toBe(false); // still held: no second grab
    target.dispatchEvent(key("keyup", "e"));
    target.dispatchEvent(key("keydown", "E"));
    target.dispatchEvent(key("keyup", "E"));
    expect(kb.read().grab).toBe(true); // a tap between ticks still counts
    expect(kb.read().grab).toBe(false);
    target.dispatchEvent(key("keydown", "e"));
    target.dispatchEvent(new Event("blur"));
    expect(kb.read()).toEqual(IDLE);
    kb.dispose();
    target.dispatchEvent(key("keydown", "ArrowDown"));
    expect(kb.read()).toEqual(IDLE);
  });
});

describe("hud", () => {
  it.each(["wrapped", "splashed", "cleared", "won"] as const)("has a status line for %s", (phase) => {
    expect(statusText(phase)).toMatch(/\w/);
  });

  it("names loads by weight, and sums up a shift", () => {
    expect(statusText("playing")).toBe("");
    expect(name("present", 8.6)).toBe("19 lbs present"); // the sim weighs in kg; players read pounds
    expect(name("thing", 1)).toBe("2 lbs thing");
    expect(name("key", 0.3)).toBe("hatch key");
    expect(name("key", 0.3)).toBe("hatch key");
    expect(name("match", 0.05)).toBe("match");
    expect(wonLines(95, 0, undefined, true)).toEqual(["Time: 1:35", "Never wrapped!", "A new best!"]);
    expect(wonLines(95, 1, 80, false)).toEqual(["Time: 1:35", "Wrapped 1 time", "Best: 1:20"]);
    expect(wonLines(95, 2, undefined, false)).toEqual(["Time: 1:35", "Wrapped 2 times"]);
  });

  it("says what E would do", async () => {
    const { scene, physics, dispose } = await createHeadlessScene();
    const world = createWorld(scene, physics, { seed: 1, room: "wrapping" });
    expect(carryText(world)).toBe("");
    expect(clockFace(world)).toBe("2:30");
    const player = script(...fetch("stick 2"));
    let text = "";
    for (let t = 0; t < 600 && !world.elf.holding; t++) {
      world.step(t, player(world));
      if (!text && carryText(world).startsWith("E: pick up")) text = carryText(world);
    }
    expect(text).toMatch(/E: pick up the \d+ lbs/);
    expect(carryText(world)).toMatch(/^Carrying the 4 lbs stick/);
    world.dispose();
    dispose();
  });

  it("reminds an elf with the key in its pocket where it goes, until the hatch is open", async () => {
    const seen = new Set<string>();
    await play(1, "lift", liftSolver(), 2700, (w) => {
      if (w.room.id === "lift" && w.pocket.has("key")) seen.add(carryText(w));
    });
    expect(seen).toContain("You've got the hatch key: take it to the hatch.");
  });

  it("tells an elf with a match how many sticks the hearth still needs, until the fire's lit", async () => {
    const seen = new Set<string>();
    await play(1, "wrapping", wrappingSolver(), 2400, (w) => {
      if (w.room.id === "wrapping" && w.pocket.has("match")) seen.add(carryText(w));
    });
    expect(seen).toContain("You've got a match: light the fire (0 of 3 sticks in the hearth).");
    expect(seen).toContain("You've got a match: light the fire (2 of 3 sticks in the hearth).");
  });

  it("warns when the nearest thing is too heavy to lift", async () => {
    const { scene, physics, dispose } = await createHeadlessScene();
    const world = createWorld(scene, physics, { seed: 1, room: "wrapping" });
    const player = script(go(3.9, -0.1));
    let text = "";
    for (let t = 0; t < 600 && !text; t++) {
      world.step(t, player(world));
      if (carryText(world).includes("too heavy")) text = carryText(world);
    }
    expect(text).toMatch(/\d+ lbs ice block is too heavy to lift \(over 44 lbs\)/);
    world.dispose();
    dispose();
  });
});

describe("the elf's looks", () => {
  it("is boxed up when wrapped and gone in the cocoa", async () => {
    const { scene, physics, dispose } = await createHeadlessScene();
    const view = createView(scene);
    const world = createWorld(scene, physics, { seed: 1 });
    view.watch(world);
    runTicks(world.room.seconds * 60, (t) => world.step(t, IDLE));
    view.frame(world, 1);
    expect(world.phase).toBe("wrapped");
    expect(scene.getMeshByName("wrapped elf")?.isEnabled()).toBe(true);
    expect(scene.getMeshByName("head")?.isEnabled()).toBe(false);
    view.elf.show("gone");
    expect(scene.getMeshByName("wrapped elf")?.isEnabled()).toBe(false);
    view.elf.dispose();
    world.dispose();
    dispose();
  });
});

describe("smoke: the whole game renders headless", () => {
  it.each(ROOMS.map((r) => r.id))("dresses the %s and runs frames through the game loop", async (room) => {
    const { scene, physics, dispose } = await createHeadlessScene();
    const view = createView(scene);
    const world = createWorld(scene, physics, { seed: 1, room });
    view.watch(world);
    const loop = createGameLoop({
      scene,
      stepper: createFixedStepper({ stepMs: TEST_STEP_MS }),
      step: (tick) => world.step(tick, { x: 1, z: 0, jump: false, grab: false }),
      onFrame: () => view.frame(world, 0),
    });
    for (let i = 0; i < 20; i++) loop.frame(TEST_STEP_MS);
    expect(scene.activeCamera).toBe(view.camera);
    expect(scene.getMaterialByName("wall")).toBeTruthy();
    expect(scene.meshes.find((m) => m.metadata?.kind === "glass")?.isVisible).toBe(false);
    expect(view.elf.root.position.x).toBeCloseTo(world.elf.mesh.position.x, 3);
    world.restartRoom();
    loop.frame(TEST_STEP_MS);
    expect(scene.getMeshByName("clock face")).toBeTruthy();
    world.dispose();
    dispose();
  });
});
