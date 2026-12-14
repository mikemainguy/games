import { createHeadlessScene } from "@g/testing";
import { TransformNode } from "@babylonjs/core";
import { describe, expect, it } from "vitest";
import { CAMERA_BETA, createCameraRig, createFollowCamera } from "../src/view/cameraRig";
import { alphaBehind } from "../src/view/steering";
import { readPad } from "../src/input/dualsense";
import { LOOK_RATE, mergeKeys, padAction, padKeys, padLook, padUsed } from "../src/view/padControls";
import { fakePad } from "./fakePad";

const pad = (opts: Parameters<typeof fakePad>[0], before?: Set<never>) => readPad(fakePad(opts), before);

describe("Hen About Town on a controller", () => {
  it("walks her with the left stick or D-pad and flaps on ×", () => {
    expect(padKeys(pad({ axes: [0, -1, 0, 0] }))).toEqual({ x: 0, z: 1, flap: false }); // stick up walks forward
    expect(padKeys(pad({ axes: [0.56, 0, 0, 0] })).x).toBeCloseTo(0.5); // part way, part speed
    expect(padKeys(pad({ held: ["left", "down", "cross"] }))).toEqual({ x: -1, z: -1, flap: true });
    expect(padKeys(pad({ held: ["cross"] }), false).flap).toBe(false); // × that started play isn't a flap
    expect(padKeys(pad({ held: ["up"], axes: [0, -1, 0, 0] })).z).toBe(1); // both at once: no faster
    expect(mergeKeys({ x: 1, z: 0, flap: false }, { x: 1, z: -0.5, flap: true })).toEqual({ x: 1, z: -0.5, flap: true });
  });

  it("turns the camera with the right stick, by time", () => {
    const right = padLook(pad({ axes: [0, 0, 1, 0] }), 1000);
    expect(right.yaw).toBeCloseTo(-LOOK_RATE.yaw);
    expect(right.pitch).toBeCloseTo(0);
    expect(padLook(pad({ axes: [0, 0, 0, -1] }), 500).pitch).toBeCloseTo(LOOK_RATE.pitch / 2); // up looks up
    expect(padLook(pad({ axes: [0, 0, 1, 1] }), 0)).toEqual({ yaw: -0, pitch: -0 }); // paused
  });

  it("starts, pauses and resumes with × and Options", () => {
    const cross = pad({ held: ["cross"] });
    const options = pad({ held: ["options"] });
    const idle = pad({});
    expect(padAction(cross, { started: false, done: false, paused: false })).toBe("begin");
    expect(padAction(options, { started: false, done: false, paused: false })).toBe("begin");
    expect(padAction(idle, { started: false, done: false, paused: false })).toBeUndefined();
    expect(padAction(cross, { started: true, done: true, paused: false })).toBe("again");
    expect(padAction(idle, { started: true, done: true, paused: false })).toBeUndefined();
    expect(padAction(options, { started: true, done: false, paused: false })).toBe("pause");
    expect(padAction(options, { started: true, done: false, paused: true })).toBe("resume");
    expect(padAction(cross, { started: true, done: false, paused: true })).toBe("resume");
    expect(padAction(cross, { started: true, done: false, paused: false })).toBeUndefined(); // playing: × flaps
  });

  it("notices the pad being played", () => {
    expect(padUsed(pad({}))).toBe(false);
    expect(padUsed(pad({ axes: [0.05, 0, 0, 0] }))).toBe(false);
    expect(padUsed(pad({ axes: [0, 0.8, 0, 0] }))).toBe(true);
    expect(padUsed(pad({ axes: [0, 0, 0.8, 0] }))).toBe(true);
    expect(padUsed(pad({ held: ["triangle"] }))).toBe(true);
  });

  it("turns the camera about her with the stick, keeps that turn, and recentres it", async () => {
    const { scene, dispose } = await createHeadlessScene();
    const camera = createFollowCamera(scene, new TransformNode("focus", scene));
    const rig = createCameraRig(camera);
    rig.frame(16, 0);
    rig.look(0.5, 10); // far past the limit: stops at the camera's lowest
    for (let i = 0; i < 200; i++) rig.frame(16, 0);
    expect(rig.yaw).toBeCloseTo(0.5);
    expect(camera.alpha).toBeCloseTo(alphaBehind(0) + 0.5, 2);
    expect(camera.beta).toBeCloseTo(camera.upperBetaLimit!, 2);
    rig.recentre();
    for (let i = 0; i < 200; i++) rig.frame(16, 0);
    expect(rig.yaw).toBeCloseTo(0);
    expect(camera.beta).toBeCloseTo(CAMERA_BETA, 2);
    dispose();
  });
});
