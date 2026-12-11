import { MeshBuilder, VertexBuffer } from "@babylonjs/core";
import { createHeadlessScene } from "@g/testing";
import { describe, expect, it } from "vitest";
import { BALL_BASE, BALL_PATCH, ballColors, patchAmount } from "../src/view/ballLook";

describe("ball look", () => {
  it("covers the ball with a fair share of patches, from every side", async () => {
    const { scene, dispose } = await createHeadlessScene();
    const sphere = MeshBuilder.CreateSphere("s", { diameter: 0.8 }, scene);
    const positions = sphere.getVerticesData(VertexBuffer.PositionKind)!;
    const colors = ballColors(positions);
    expect(colors).toHaveLength((positions.length / 3) * 4);
    const patched = [];
    for (let v = 0; v < colors.length; v += 4) patched.push(colors[v]! < (BALL_BASE[0] + BALL_PATCH[0]) / 2);
    const share = patched.filter(Boolean).length / patched.length;
    expect(share).toBeGreaterThan(0.15);
    expect(share).toBeLessThan(0.6);
    // Every view of the ball (each half) shows some patch, so turning is visible whichever way it rolls.
    for (const axis of [0, 1, 2]) {
      for (const sign of [1, -1]) {
        let seen = false;
        for (let v = 0; v < positions.length; v += 3) if (positions[v + axis]! * sign > 0.1 && patched[v / 3]) seen = true;
        expect(seen, `axis ${axis} ${sign}`).toBe(true);
      }
    }
    dispose();
  });

  it("is smooth, fixed and within the two colours", () => {
    expect(patchAmount(0, 1, 0)).toBe(patchAmount(0, 1, 0));
    for (let k = 0; k < 200; k++) {
      const [x, y, z] = [Math.sin(k), Math.cos(k * 1.3), Math.sin(k * 0.7)];
      const t = patchAmount(x, y, z);
      expect(t).toBeGreaterThanOrEqual(0);
      expect(t).toBeLessThanOrEqual(1);
      expect(Math.abs(patchAmount(x + 0.001, y, z) - t)).toBeLessThan(0.05); // no hard edges
    }
    expect(ballColors([0, 0, 0]).slice(3)).toEqual([1]);
  });
});
