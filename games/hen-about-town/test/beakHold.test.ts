import { TransformNode, Vector3 } from "@babylonjs/core";
import { createHeadlessScene } from "@g/testing";
import { describe, expect, it } from "vitest";
import { LEVEL_PITCH, holdFrom, inFrameOf } from "../src/view/beakHold";
import { GRIPS } from "../src/view/items";

describe("holding things in her beak", () => {
  it("holds at the beak, tilting and turning with her head; level when her head is", () => {
    const level = holdFrom(new Vector3(0, 0.415, 0.077), new Vector3(0, 0.407, 0));
    expect(level.pitch).toBeCloseTo(0);
    expect(level.yaw).toBeCloseTo(0);
    const down = holdFrom(new Vector3(0, 0.3, 0.05), new Vector3(0, 0.4, 0)); // head down: tips forward (+x rotation)
    expect(down.pitch).toBeGreaterThan(0.5);
    const left = holdFrom(new Vector3(-0.05, 0.4, 0.05), new Vector3(0, 0.4, 0)); // looking to her left (-x)
    expect(left.yaw).toBeCloseTo(-Math.PI / 4);
    expect(holdFrom(new Vector3(1, 2, 3))).toEqual({ at: new Vector3(1, 2, 3), pitch: 0, yaw: 0 });
    expect(LEVEL_PITCH).toBeLessThan(0); // her beak points a touch up at rest
  });

  it("reads where a bone is in her root's frame, wherever and however turned she stands", async () => {
    const { scene, dispose } = await createHeadlessScene();
    const root = new TransformNode("root", scene);
    root.position.set(5, 0, -3);
    root.rotation.y = Math.PI / 2;
    const bone = new TransformNode("bone", scene);
    bone.parent = root;
    bone.position.set(0, 0.4, 0.2);
    root.computeWorldMatrix(true);
    bone.computeWorldMatrix(true);
    const at = inFrameOf(root, bone);
    expect(at.x).toBeCloseTo(0);
    expect(at.y).toBeCloseTo(0.4);
    expect(at.z).toBeCloseTo(0.2);
    dispose();
  });

  it("hangs each thing below the beak, small enough for a hen", () => {
    for (const grip of Object.values(GRIPS)) {
      expect(grip.y).toBeLessThan(0);
      expect(grip.scale).toBeLessThanOrEqual(0.8);
    }
  });
});
