import { MeshBuilder, TransformNode } from "@babylonjs/core";
import { createHeadlessScene } from "@g/testing";
import { describe, expect, it } from "vitest";
import { CAMERA_ZOOM, createCameraRig, createFollowCamera } from "../src/view/cameraRig";
import { SIGHT, type Sightline, clearView, createSightline, hidesHer, offset } from "../src/view/cameraSight";

const want = { alpha: -Math.PI / 2, beta: 1.1, radius: 5.5 };
const open: Sightline = (_a, _b, r) => r;
/** A wall `d` away, as high as `top` (in beta: anything flatter than it is blocked). */
const wall = (d: number, top: number): Sightline => (_a, beta, r) => (beta > top ? Math.min(r, d) : r);

describe("keeping her in sight", () => {
  it("stays put when nothing's in the way", () => {
    expect(clearView(want, open, 0.45)).toEqual({ beta: 1.1, radius: 5.5 });
  });

  it("comes in front of what's in the way, a margin short", () => {
    expect(clearView(want, wall(3, 0.2), 0.45)).toEqual({ beta: 1.1, radius: 3 - SIGHT.margin });
  });

  it("tilts up over something close behind her, only as far as it must", () => {
    const view = clearView(want, wall(1, 0.9), 0.45);
    expect(view.radius).toBe(5.5);
    expect(view.beta).toBeLessThanOrEqual(0.9);
    expect(view.beta).toBeGreaterThan(0.45);
  });

  it("goes as high as it can and as near as it must when tilting doesn't help, and never nearer than the nearest", () => {
    const high = clearView(want, wall(1.5, 0.1), 0.45);
    expect(high.beta).toBeCloseTo(0.45);
    expect(high.radius).toBeCloseTo(1.5 - SIGHT.margin);
    expect(clearView(want, wall(0.2, 0.1), 0.45).radius).toBe(SIGHT.nearest);
    expect(clearView(want, wall(1, 0.1), 0.45, { ...SIGHT, tiltSteps: 0 })).toEqual({ beta: 1.1, radius: SIGHT.nearest });
  });

  it("sees houses and trucks in the way, not pickets, poles or things hidden", async () => {
    const { scene, dispose } = await createHeadlessScene();
    const focus = new TransformNode("focus", scene);
    const sight = createSightline(scene, focus);
    expect(sight(want.alpha, want.beta, 5.5)).toBe(5.5);
    const at = offset(want.alpha, want.beta, 3);
    const house = MeshBuilder.CreateBox("house", { size: 1 }, scene);
    house.position.copyFrom(at);
    house.computeWorldMatrix(true);
    expect(hidesHer(house)).toBe(true);
    expect(sight(want.alpha, want.beta, 5.5)).toBeGreaterThan(2.3); // its near face
    expect(sight(want.alpha, want.beta, 5.5)).toBeLessThan(2.6);
    house.isVisible = false;
    expect(sight(want.alpha, want.beta, 5.5)).toBe(5.5);
    const picket = MeshBuilder.CreateBox("picket", { width: 0.08, height: 1, depth: 0.03 }, scene);
    picket.computeWorldMatrix(true);
    expect(hidesHer(picket)).toBe(false);
    dispose();
  });

  it("moves the camera in quickly, back out slowly, and keeps the player's zoom within its limits", async () => {
    const { scene, dispose } = await createHeadlessScene();
    const camera = createFollowCamera(scene, new TransformNode("focus", scene));
    let blocked = true;
    const rig = createCameraRig(camera, (a, b, r) => (blocked ? wall(2, 0.1)(a, b, r) : r));
    for (let i = 0; i < 20; i++) rig.frame(16, 0);
    expect(camera.radius).toBeCloseTo(2 - SIGHT.margin, 1);
    blocked = false;
    rig.frame(16, 0);
    expect(camera.radius).toBeLessThan(2.5); // easing out, not jumping
    for (let i = 0; i < 200; i++) rig.frame(16, 0);
    expect(camera.radius).toBeCloseTo(5.5, 1);
    camera.radius = 40; // a wheel spun far out
    for (let i = 0; i < 200; i++) rig.frame(16, 0);
    expect(camera.radius).toBeCloseTo(CAMERA_ZOOM[1], 1);
    dispose();
  });
});
