import { createFixedStepper } from "@g/core";
import { allowRawCubeTextures } from "@g/materials/testing";
import { createGameLoop } from "@g/render";
import { TEST_STEP_MS, createHeadlessScene, keyEvent as key, runTicks } from "@g/testing";
import { describe, expect, it } from "vitest";
import { createWorld } from "../src/sim/world";
import { DUSK_MS, LANTERN_COUNT } from "../src/view/ending";
import { hintText, nearestShy } from "../src/view/hud";
import { createKeyboardInput } from "../src/view/keyboard";
import { createStory } from "../src/view/story";
import { CAMERA_RADIUS, createView } from "../src/view/view";
import { befriendAll } from "./bots";

describe("keyboard input", () => {
  it("walks with arrows or WASD, jumps with Space and grooms with E; Shift does nothing", () => {
    const target = new EventTarget();
    const kb = createKeyboardInput(target);
    expect(kb.read()).toEqual({ x: 0, z: 0, jump: false, groom: false });
    target.dispatchEvent(key("keydown", "ArrowRight"));
    target.dispatchEvent(key("keydown", "W"));
    const space = key("keydown", " ");
    target.dispatchEvent(space);
    expect(space.defaultPrevented).toBe(true);
    expect(kb.read()).toEqual({ x: 1, z: 1, jump: true, groom: false });
    target.dispatchEvent(key("keydown", "Shift"));
    expect(kb.read()).toMatchObject({ x: 1, z: 1 }); // no tiptoe: nothing punishes hurrying (dec-w4t8p29)
    target.dispatchEvent(key("keydown", "E"));
    expect(kb.read().groom).toBe(true);
    target.dispatchEvent(new Event("blur"));
    expect(kb.read()).toEqual({ x: 0, z: 0, jump: false, groom: false });
    kb.dispose();
    target.dispatchEvent(key("keydown", "ArrowDown"));
    expect(kb.read().z).toBe(0);
  });
});

describe("smoke: the whole game renders headless", () => {
  it("dresses the world, plays the journey through the game loop, and ends under the lanterns Punch let go", async () => {
    const { engine, scene, physics, dispose } = await createHeadlessScene();
    allowRawCubeTextures(engine);
    const view = createView(scene, { textureSize: 8, glow: false });
    const world = createWorld(scene, physics, { seed: 1 });
    const story = createStory(world);
    view.dress(world);
    expect(world.punch.mesh.isVisible).toBe(false);
    expect(world.terrain.ground.material).toBe(view.looks.ground);
    expect(view.camera.radius).toBe(CAMERA_RADIUS);
    expect(hintText(world)).toMatch(/^Left and Right to turn/);
    expect(hintText(world, "touch")).toMatch(/^Drag the circle/);
    expect(hintText(world, "turn")).toMatch(/^Left and Right to turn/);

    const bot = befriendAll();
    const loop = createGameLoop({
      scene,
      stepper: createFixedStepper({ stepMs: TEST_STEP_MS }),
      step: (tick) => world.step(tick, bot(tick, world)),
      onFrame: ({ steps }) => {
        view.animate(world, steps * TEST_STEP_MS);
        story.update(world, steps * TEST_STEP_MS);
      },
    });
    for (let i = 0; i < 30; i++) loop.frame(TEST_STEP_MS);
    expect(world.phase).toBe("playing");
    const punchModel = scene.getTransformNodeByName("punch-model")!;
    expect(punchModel.position.asArray()).toEqual(world.punch.mesh.position.asArray());

    // Play headless (no rendering) until Punch is grooming, then check the hint and body language on rendered frames.
    let tick = 30;
    while (world.grooming === undefined) tick = runTicks(1, (t) => world.step(t, bot(t, world)), undefined, tick);
    loop.frame(TEST_STEP_MS);
    expect(hintText(world)).toBe("Grooming…");
    expect(world.anchor.pose).toBe("one-arm"); // the plush tucked under one arm while he grooms
    expect(scene.getTransformNodeByName("plush-torso-look")!.parent).toBe(world.plush.torso); // drawn over its ragdoll
    expect(nearestShy(world)?.index).toBe(world.grooming);
    const groomed = world.grooming!;
    while (world.troop[groomed]!.trust < 0.5) tick = runTicks(1, (t) => world.step(t, bot(t, world)), undefined, tick);
    loop.frame(TEST_STEP_MS);
    expect(view.hearts.count).toBe(1); // warming to him

    while (world.friends === 0) tick = runTicks(1, (t) => world.step(t, bot(t, world)), undefined, tick);
    loop.frame(TEST_STEP_MS);
    expect(view.hearts.count).toBeGreaterThanOrEqual(5);

    while (world.phase !== "won") tick = runTicks(1, (t) => world.step(t, bot(t, world)), undefined, tick);
    for (let i = 0; i < 60; i++) loop.frame(100); // the troop gathers; dusk comes, but no lanterns yet
    expect(world.canRelease).toBe(true);
    expect(hintText(world)).toBe("Press Space to let your lantern go");
    expect(hintText(world, "touch")).toBe("Tap Jump to let your lantern go");
    expect(view.ending.lanterns).toBe(0);
    expect(view.ending.dusk).toBe(1);
    world.step(tick++, { x: 0, z: 0, jump: false, groom: false });
    world.step(tick, { x: 0, z: 0, jump: true, groom: false });
    expect(world.phase).toBe("released");
    loop.frame(16);
    expect(view.ending.lanterns).toBe(1); // Punch's own, first
    for (let i = 0; i < 140; i++) loop.frame(100); // the loop catches up at most 5 ticks a frame
    expect(hintText(world)).toBe("");
    expect(view.ending.lanterns).toBe(LANTERN_COUNT);
    expect(view.ending.ms).toBeGreaterThanOrEqual(DUSK_MS);
    expect(view.ending.dusk).toBe(1);
    expect(view.looks.daySky.isVisible).toBe(false);
    expect(view.hearts.count).toBe(0);
    expect(scene.activeCamera).toBe(view.camera);

    // A new day: the evening and the old models are cleared away.
    world.dispose();
    story.dispose();
    const next = createWorld(scene, physics, { seed: 2 });
    view.dress(next);
    view.animate(next, 16);
    expect(view.ending.lanterns).toBe(0);
    expect(view.looks.daySky.isVisible).toBe(true);
    expect(scene.getTransformNodeByName("punch-model")!.position.asArray()).toEqual(next.punch.mesh.position.asArray());
    next.dispose();
    dispose();
  });

  it("warms the light as friends join, and turns Punch to face the monkey he grooms", async () => {
    const { engine, scene, physics, dispose } = await createHeadlessScene();
    allowRawCubeTextures(engine);
    const view = createView(scene, { textureSize: 8, glow: false });
    const world = createWorld(scene, physics, { seed: 4 });
    view.dress(world);
    view.animate(world, 16);
    const morning = view.daylight.sun.diffuse.b;
    const bot = befriendAll();
    const hints = new Set<string>();
    let tick = 0;
    while (world.grooming === undefined) {
      tick = runTicks(1, (t) => world.step(t, bot(t, world)), undefined, tick);
      hints.add(hintText(world));
    }
    expect(hints).toContain("Hold E to groom");
    for (let i = 0; i < 40; i++) view.animate(world, 16);
    const groomed = world.troop[world.grooming!]!.mesh.position;
    const at = world.punch.mesh.position;
    const facing = scene.getTransformNodeByName("punch-model")!.rotation.y;
    expect(Math.cos(facing - Math.atan2(groomed.x - at.x, groomed.z - at.z))).toBeGreaterThan(0.95);
    while (world.friends < 5) tick = runTicks(1, (t) => world.step(t, bot(t, world)), undefined, tick);
    for (let i = 0; i < 60; i++) view.animate(world, 200);
    expect(view.daylight.sun.diffuse.b).toBeLessThan(morning - 0.2); // golden
    world.dispose();
    dispose();
  });
});
