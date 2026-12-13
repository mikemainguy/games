import { allowRawCubeTextures } from "@g/materials/testing";
import { createHeadlessScene } from "@g/testing";
import { describe, expect, it } from "vitest";
import { createWorld } from "../src/sim/world";
import { TURN_RATE, alphaBehind, createSteering, headingFrom } from "../src/view/steering";
import { createView } from "../src/view/view";

const keys = (x: number, z: number) => ({ x, z, jump: false, groom: false });

describe("turn-and-walk keys (the keyboard's controls)", () => {
  it("turn with Left and Right, and walk forward and back the way Punch faces", () => {
    const steer = createSteering(0);
    expect(steer.step(keys(0, 1), 16)).toEqual(keys(0, 1)); // facing +z: Up walks that way
    expect(steer.step(keys(0, -1), 16).z).toBe(-1); // Down backs up
    for (let i = 0; i < 60; i++) steer.step(keys(1, 0), 1000 / 60); // a second of Right
    expect(steer.heading).toBeCloseTo(TURN_RATE);
    steer.reset(Math.PI / 2); // facing +x
    const walk = steer.step({ x: 0, z: 1, jump: true, groom: false }, 0);
    expect(walk.x).toBeCloseTo(1);
    expect(walk.z).toBeCloseTo(0);
    expect(walk.jump).toBe(true);
    expect(steer.step(keys(5, 5), 0).x).toBeCloseTo(1); // no faster than a full press
  });

  it("put the camera behind him, and face where the camera looks", () => {
    for (const h of [0, 1, -2.5]) {
      const a = alphaBehind(h);
      expect(Math.cos(a)).toBeCloseTo(-Math.sin(h)); // the camera sits opposite the way he faces
      expect(Math.sin(a)).toBeCloseTo(-Math.cos(h));
      expect(headingFrom(a)).toBeCloseTo(h);
    }
  });

  it("turn Punch's model to his heading and swing the camera round behind him", async () => {
    const { engine, scene, physics, dispose } = await createHeadlessScene();
    allowRawCubeTextures(engine);
    const view = createView(scene, { textureSize: 8, glow: false });
    const world = createWorld(scene, physics, { seed: 1 });
    view.dress(world);
    view.steer(1);
    for (let i = 0; i < 120; i++) view.animate(world, 16);
    expect(scene.getTransformNodeByName("punch-model")!.rotation.y).toBeCloseTo(1);
    expect(Math.cos(view.camera.alpha)).toBeCloseTo(Math.cos(alphaBehind(1)));
    expect(Math.sin(view.camera.alpha)).toBeCloseTo(Math.sin(alphaBehind(1)));
    dispose();
  });
});
