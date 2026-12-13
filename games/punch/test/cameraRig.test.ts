import { TransformNode } from "@babylonjs/core";
import { createHeadlessScene } from "@g/testing";
import { describe, expect, it } from "vitest";
import { CAMERA_BETA, CAMERA_RADIUS, OVERLOOK_BETA, chain, createCameraRig, createFollowCamera, overlook } from "../src/view/cameraRig";

const settle = (rig: ReturnType<typeof createCameraRig>, frames = 120, behind?: number) => {
  for (let i = 0; i < frames; i++) rig.frame(16, behind);
};

describe("the camera keeps the player's angles", () => {
  it("keeps a drag, horizontal and vertical, through a nudge, and returns to it once the nudge is over", async () => {
    const { scene, dispose } = await createHeadlessScene();
    const camera = createFollowCamera(scene, new TransformNode("focus", scene));
    const rig = createCameraRig(camera);
    rig.reset(0);
    expect([camera.alpha, camera.beta, camera.radius]).toEqual([0, CAMERA_BETA, CAMERA_RADIUS]);
    camera.alpha += 0.5; // the player drags
    camera.beta += 0.2;
    settle(rig);
    expect(rig.yaw).toBeCloseTo(0.5);
    expect(rig.pitch).toBeCloseTo(CAMERA_BETA + 0.2);
    expect(camera.alpha).toBeCloseTo(0.5); // it stays where they left it
    rig.nudge = ({ alpha, beta }) => ({ alpha: alpha + 1, beta: beta - 0.3 }); // e.g. to see over a wall
    settle(rig);
    expect(camera.alpha).toBeCloseTo(1.5);
    expect(camera.beta).toBeCloseTo(CAMERA_BETA - 0.1);
    expect(rig.yaw).toBeCloseTo(0.5); // the player's angles don't move with it
    camera.beta += 0.1; // a drag while nudged still counts
    settle(rig);
    expect(rig.pitch).toBeCloseTo(CAMERA_BETA + 0.3);
    rig.nudge = undefined;
    settle(rig);
    expect(camera.alpha).toBeCloseTo(0.5); // back to theirs
    expect(camera.beta).toBeCloseTo(CAMERA_BETA + 0.3);
    dispose();
  });

  it("keeps the player's height, zoom and turn into a new day, and isn't fooled by the ending's orbit", async () => {
    const { scene, dispose } = await createHeadlessScene();
    const camera = createFollowCamera(scene, new TransformNode("focus", scene));
    const rig = createCameraRig(camera);
    rig.reset(1);
    camera.alpha += 0.4;
    camera.beta = 0.6;
    camera.radius = 14;
    settle(rig);
    rig.release(); // the ending orbits on its own
    camera.alpha += 2;
    camera.beta = 1.22;
    camera.radius = 12;
    rig.reset(-1); // a new day, looking in from elsewhere
    expect(camera.alpha).toBeCloseTo(-0.6); // the day's look, turned as the player had turned the last
    expect(camera.beta).toBeCloseTo(0.6);
    expect(camera.radius).toBe(14);
    rig.frame(16);
    expect(rig.yaw).toBeCloseTo(-0.6); // the orbit wasn't taken for a drag
    dispose();
  });

  it("with the turn keys, keeps the player's turn as an offset from behind Punch", async () => {
    const { scene, dispose } = await createHeadlessScene();
    const camera = createFollowCamera(scene, new TransformNode("focus", scene));
    const rig = createCameraRig(camera);
    rig.reset(0);
    settle(rig, 120, 2);
    expect(camera.alpha).toBeCloseTo(2); // straight behind him
    camera.alpha += 0.3;
    settle(rig, 120, 2.5); // he turns; the camera follows, still 0.3 off
    expect(rig.yaw).toBeCloseTo(0.3);
    expect(camera.alpha).toBeCloseTo(2.8);
    dispose();
  });
});

describe("the story's opening", () => {
  it("looks down over the enclosure, settles back to the player's angle, and chains with other nudges", () => {
    const wanted = { alpha: 1, beta: 1.2 };
    expect(overlook(1)(wanted)).toEqual({ alpha: 1, beta: OVERLOOK_BETA });
    expect(overlook(0)(wanted)).toEqual(wanted);
    expect(overlook(0.5)(wanted).beta).toBeCloseTo((1.2 + OVERLOOK_BETA) / 2);
    const turn = ({ alpha, beta }: { alpha: number; beta: number }) => ({ alpha: alpha + 1, beta });
    expect(chain(overlook(1), undefined, turn)(wanted)).toEqual({ alpha: 2, beta: OVERLOOK_BETA });
  });
});
