import { createFixedStepper } from "@g/core";
import { allowRawCubeTextures } from "@g/materials/testing";
import { createGameLoop } from "@g/render";
import { TEST_STEP_MS, createHeadlessScene, keyEvent as key, runTicks } from "@g/testing";
import { describe, expect, it } from "vitest";
import { createWorld } from "../src/sim/world";
import { DUSK_MS, LANTERN_COUNT } from "../src/view/ending";
import { formatClock, nearestShy, READY_TEXT, statsText, statusText } from "../src/view/hud";
import { TIPTOE_SPEED, createKeyboardInput } from "../src/view/keyboard";
import { eventMessages } from "../src/view/messages";
import { CAMERA_RADIUS, createView } from "../src/view/view";
import { befriendAll } from "./bots";

describe("keyboard input", () => {
  it("walks with arrows or WASD, tiptoes with Shift, jumps with Space and grooms with E", () => {
    const target = new EventTarget();
    const kb = createKeyboardInput(target);
    expect(kb.read()).toEqual({ x: 0, z: 0, jump: false, groom: false });
    target.dispatchEvent(key("keydown", "ArrowRight"));
    target.dispatchEvent(key("keydown", "W"));
    const space = key("keydown", " ");
    target.dispatchEvent(space);
    expect(space.defaultPrevented).toBe(true);
    expect(kb.read()).toEqual({ x: 1, z: 1, jump: true, groom: false });
    const shift = key("keydown", "Shift");
    target.dispatchEvent(shift);
    expect(shift.defaultPrevented).toBe(false);
    expect(kb.read()).toMatchObject({ x: TIPTOE_SPEED, z: TIPTOE_SPEED });
    target.dispatchEvent(key("keydown", "E"));
    expect(kb.read().groom).toBe(true);
    target.dispatchEvent(new Event("blur"));
    expect(kb.read()).toEqual({ x: 0, z: 0, jump: false, groom: false });
    kb.dispose();
    target.dispatchEvent(key("keydown", "ArrowDown"));
    expect(kb.read().z).toBe(0);
  });
});

describe("hud", () => {
  it("formats the clock, rounding up", () => {
    expect(formatClock(0)).toBe("0:00");
    expect(formatClock(1)).toBe("0:01");
    expect(formatClock(60 * 61)).toBe("1:01");
    expect(formatClock(-5)).toBe("0:00");
  });

  it("says how the day is going", () => {
    const base = { friends: 2, troopSize: 6, played: 600, dayTicks: 1200, best: undefined };
    expect(statsText({ ...base, phase: "ready" })).toBe("Friends 2/6 · a whole day ahead");
    expect(statsText({ ...base, phase: "playing" })).toBe("Friends 2/6 · sunset in 0:10");
    expect(statsText({ ...base, phase: "won", best: 600 })).toBe("Friends 2/6 · day took 0:10 · best day 0:10");
    expect(statsText({ ...base, phase: "lost" })).toBe("Friends 2/6 · the sun has set");
  });
});

describe("smoke: the whole game renders headless", () => {
  it("dresses the world, plays a day through the game loop, and ends under the lanterns", async () => {
    const { engine, scene, physics, dispose } = await createHeadlessScene();
    allowRawCubeTextures(engine);
    const view = createView(scene, { textureSize: 8, glow: false });
    const world = createWorld(scene, physics, { seed: 1 });
    const messages = eventMessages(world);
    view.dress(world);
    expect(world.punch.mesh.isVisible).toBe(false);
    expect(world.terrain.ground.material).toBe(view.looks.ground);
    expect(view.camera.radius).toBe(CAMERA_RADIUS);
    expect(statusText(world, messages.text)).toBe(READY_TEXT);

    const bot = befriendAll();
    const loop = createGameLoop({
      scene,
      stepper: createFixedStepper({ stepMs: TEST_STEP_MS }),
      step: (tick) => world.step(tick, bot(tick, world)),
      onFrame: ({ steps }) => {
        view.animate(world, steps * TEST_STEP_MS);
        messages.update(steps * TEST_STEP_MS);
      },
    });
    for (let i = 0; i < 30; i++) loop.frame(TEST_STEP_MS);
    expect(world.phase).toBe("playing");
    const punchModel = scene.getTransformNodeByName("punch-model")!;
    expect(punchModel.position.asArray()).toEqual(world.punch.mesh.position.asArray());

    // Play headless (no rendering) until Punch is grooming, then check the HUD and trust bar on a rendered frame.
    let tick = 30;
    while (world.grooming === undefined) tick = runTicks(1, (t) => world.step(t, bot(t, world)), undefined, tick);
    loop.frame(TEST_STEP_MS);
    expect(statusText(world, undefined)).toMatch(/^Grooming… \d+%$/);
    expect(nearestShy(world)?.index).toBe(world.grooming);
    expect(scene.getTransformNodeByName(`monkey-${world.grooming}-trust`)!.isEnabled()).toBe(true);

    while (world.friends === 0) tick = runTicks(1, (t) => world.step(t, bot(t, world)), undefined, tick);
    expect(messages.text).toMatch(/friend/i);
    loop.frame(TEST_STEP_MS);
    expect(view.hearts.count).toBe(5);

    while (world.phase !== "won") tick = runTicks(1, (t) => world.step(t, bot(t, world)), undefined, tick);
    expect(statusText(world, undefined)).toBe("");
    for (let i = 0; i < 100; i++) loop.frame(100); // the loop catches up at most 5 ticks a frame
    expect(view.ending.lanterns).toBe(LANTERN_COUNT);
    expect(view.ending.ms).toBeGreaterThanOrEqual(DUSK_MS);
    expect(view.ending.dusk).toBe(1);
    expect(view.looks.daySky.isVisible).toBe(false);
    expect(view.hearts.count).toBe(0);
    expect(scene.activeCamera).toBe(view.camera);

    // A new day: the evening and the old models are cleared away.
    world.dispose();
    messages.dispose();
    const next = createWorld(scene, physics, { seed: 2 });
    view.dress(next);
    view.animate(next, 16);
    expect(view.ending.lanterns).toBe(0);
    expect(view.looks.daySky.isVisible).toBe(true);
    expect(scene.getTransformNodeByName("punch-model")!.position.asArray()).toEqual(next.punch.mesh.position.asArray());
    next.dispose();
    dispose();
  });

  it("darkens into the evening at sunset, without lanterns", async () => {
    const { engine, scene, physics, dispose } = await createHeadlessScene();
    allowRawCubeTextures(engine);
    const view = createView(scene, { textureSize: 8, glow: false });
    const world = createWorld(scene, physics, { seed: 1, dayTicks: 30 });
    view.dress(world);
    runTicks(40, (t) => world.step(t, { x: 1, z: 0, jump: false, groom: false }));
    expect(world.phase).toBe("lost");
    view.animate(world, DUSK_MS / 2);
    expect(view.ending.dusk).toBeGreaterThan(0.4);
    expect(view.ending.lanterns).toBe(0);
    expect(view.daylight.sky.intensity).toBeLessThan(0.6);
    world.dispose();
    dispose();
  });

  it("turns Punch to face the monkey he grooms, and startled monkeys throw up their arms", async () => {
    const { engine, scene, physics, dispose } = await createHeadlessScene();
    allowRawCubeTextures(engine);
    const view = createView(scene, { textureSize: 8, glow: false });
    const world = createWorld(scene, physics, { seed: 4 });
    view.dress(world);
    const messages = eventMessages(world);
    const bot = befriendAll();
    const hints = new Set<string>();
    let tick = 0;
    while (world.grooming === undefined) {
      tick = runTicks(1, (t) => world.step(t, bot(t, world)), undefined, tick);
      hints.add(statusText(world, undefined));
    }
    expect(hints).toContain("Tiptoe closer (Shift), then hold E");
    for (let i = 0; i < 40; i++) view.animate(world, 16);
    const groomed = world.troop[world.grooming!]!.mesh.position;
    const at = world.punch.mesh.position;
    const facing = scene.getTransformNodeByName("punch-model")!.rotation.y;
    expect(Math.cos(facing - Math.atan2(groomed.x - at.x, groomed.z - at.z))).toBeGreaterThan(0.95);
    // A rush: hurry straight off at full speed, which startles the monkey into a hop.
    const away = at.subtract(groomed).normalize();
    let startled = -1;
    world.events.on("startled", ({ monkey }) => (startled = monkey));
    while (startled < 0) tick = runTicks(1, (t) => world.step(t, { x: away.x, z: away.z, jump: false, groom: false }), undefined, tick);
    expect(statusText(world, messages.text)).toMatch(/^Too fast!/);
    messages.update(5000);
    expect(messages.text).toBeUndefined();
    messages.dispose();
    runTicks(5, (t) => world.step(t, { x: 0, z: 0, jump: false, groom: false }), undefined, tick);
    view.animate(world, 16);
    expect(scene.getTransformNodeByName(`monkey-${startled}-armL`)!.rotation.x).toBeLessThan(-2);
    expect(scene.getTransformNodeByName(`monkey-${startled}-model`)!.position.asArray()).toEqual(world.troop[startled]!.mesh.position.asArray());
    world.dispose();
    dispose();
  });
});
