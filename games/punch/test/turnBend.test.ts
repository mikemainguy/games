import { Quaternion, TransformNode, Vector3 } from "@babylonjs/core";
import { createHeadlessScene } from "@g/testing";
import { describe, expect, it } from "vitest";
import { STILL_BELOW, TURN_FROM, clipRate, motionFor, turnBend } from "../src/view/clips";
import { bendInto } from "../src/view/turnBend";
import { turnRate } from "../src/view/pose";

const still = { speed: 0, grounded: true, grooming: false, groomed: false };

describe("turning (clips)", () => {
  it("turns on the spot left or right, but walks, runs, grooms and sits as before", () => {
    expect(motionFor({ ...still, turn: 2 })).toBe("turnRight");
    expect(motionFor({ ...still, turn: -2 })).toBe("turnLeft");
    expect(motionFor({ ...still, turn: TURN_FROM / 2 })).toBe("idle"); // a slow drift isn't a turn
    expect(motionFor({ ...still, speed: 2, turn: 2 })).toBe("walk"); // a walking turn walks (and bends)
    expect(motionFor({ ...still, grooming: true, turn: 2 })).toBe("groom");
    expect(clipRate("turnLeft", 0, 2.6)).toBeGreaterThan(clipRate("turnLeft", 0, 1)); // quicker turn, quicker steps
    expect(clipRate("turnRight", 0, 99)).toBeLessThanOrEqual(0.9);
  });

  it("bends into a turn most on the spot, gently while walking, the right way round", () => {
    expect(turnBend(2.6, 0)).toBeCloseTo(0.6);
    expect(turnBend(-2.6, 0)).toBeCloseTo(-0.6);
    expect(turnBend(2.6, STILL_BELOW + 1)).toBeCloseTo(0.3);
    expect(turnBend(99, 0)).toBeCloseTo(0.6);
    expect(turnBend(0, 0)).toBe(0);
  });
});

describe("bending a rig into a turn", () => {
  it.each([false, true])("swings a bone's child clockwise from above for a right turn, by its share (mirrored frame: %s)", async (mirrored) => {
    const { scene, dispose } = await createHeadlessScene();
    const model = new TransformNode("model", scene);
    model.rotation.y = 0.7; // the monkey faces somewhere
    const file = new TransformNode("file-root", scene);
    file.parent = model;
    if (mirrored) {
      file.scaling.set(1, 1, -1); // glTF's handedness flip, as the loader does it
      file.rotationQuaternion = Quaternion.RotationAxis(Vector3.Up(), Math.PI);
    }
    const spine = new TransformNode("spine", scene);
    spine.parent = file;
    spine.rotationQuaternion = Quaternion.FromEulerAngles(0.4, -1.1, 0.9); // a Biped bone's own odd axes
    const head = new TransformNode("head", scene);
    head.parent = spine;
    head.position.set(0.3, -0.2, 0.5);
    const headingOf = () => {
      spine.computeWorldMatrix(true);
      const s = spine.getAbsolutePosition();
      const h = head.computeWorldMatrix(true) && head.getAbsolutePosition();
      return Math.atan2(h.x - s.x, h.z - s.z);
    };
    const before = headingOf();
    bendInto([[spine, 0.5]], 0.4, [model, file]);
    const after = headingOf();
    const turned = Math.atan2(Math.sin(after - before), Math.cos(after - before));
    expect(turned).toBeCloseTo(0.2, 3); // half of 0.4, clockwise from above (yaw grows)
    bendInto([[spine, 0.5]], 0, [model, file]); // no bend: untouched
    expect(headingOf()).toBeCloseTo(after, 6);
    dispose();
  });
});

describe("how fast a model turns", () => {
  it("measures its yaw's change per second, the short way round, smoothed", () => {
    let rate = 0;
    for (let i = 0; i < 60; i++) rate = turnRate(rate, i * 0.04, (i + 1) * 0.04, 16);
    expect(rate).toBeCloseTo(2.5, 1); // 0.04 rad every 16 ms
    expect(turnRate(1, 3.1, -3.1, 16)).toBeGreaterThan(1); // across ±π it's a small right turn, not a spin
    expect(turnRate(1, 0, 1, 0)).toBe(1); // no time passed: unchanged
  });
});

describe("where Punch holds his plush", () => {
  it("is his hand as drawn, nudged out to his right and up", async () => {
    const { gripOf, GRIP_BESIDE } = await import("../src/view/pose");
    const hand = { getAbsolutePosition: () => ({ x: 1.1, y: 0.2, z: 2.3 }) };
    const g = gripOf(hand, { x: 1, y: 0.5, z: 2 }, 0); // facing +z: his right is +x
    expect(g.x).toBeCloseTo(0.1 + GRIP_BESIDE.right);
    expect(g.y).toBeCloseTo(-0.3 + GRIP_BESIDE.up);
    expect(g.z).toBeCloseTo(0.3);
    const turned = gripOf(hand, { x: 1, y: 0.5, z: 2 }, Math.PI / 2); // facing +x: his right is -z
    expect(turned.z).toBeCloseTo(0.3 - GRIP_BESIDE.right);
  });
});
