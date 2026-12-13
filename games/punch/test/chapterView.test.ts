import { type PBRMaterial, Vector3 } from "@babylonjs/core";
import { allowRawCubeTextures } from "@g/materials/testing";
import { createHeadlessScene } from "@g/testing";
import { describe, expect, it } from "vitest";
import {
  CHAPTER_TITLES,
  TITLE_FADE_IN_MS,
  TITLE_HOLD_MS,
  TITLE_MS,
  createChapterTitle,
  titleOpacity,
} from "../src/view/chapterTitle";
import { createLooks } from "../src/view/looks";
import { ARM_POSES, createHolding, createPlush, poseEase } from "../src/view/plush";
import type { MonkeyModel } from "../src/view/monkeyModel";
import { PARTS } from "../src/sim/ragdoll";
import { createWorld } from "../src/sim/world";

describe("chapter titles", () => {
  it("fade in, rest and fade out smoothly, with no jump anywhere", () => {
    expect(titleOpacity(0)).toBe(0);
    expect(titleOpacity(TITLE_MS)).toBe(0);
    expect(titleOpacity(TITLE_FADE_IN_MS + TITLE_HOLD_MS / 2)).toBe(1);
    let last = 0;
    let biggest = 0;
    for (let ms = 0; ms <= TITLE_MS; ms += 16) {
      const o = titleOpacity(ms);
      biggest = Math.max(biggest, Math.abs(o - last));
      last = o;
    }
    expect(biggest).toBeLessThan(0.025); // at 60 fps no frame changes it by more than 2.5%
  });

  it("names all five chapters, each differently (the words are the user's to edit)", () => {
    const titles = Object.values(CHAPTER_TITLES);
    expect(titles).toHaveLength(5);
    expect(titles.every((t) => t.trim().length > 0)).toBe(true);
    expect(new Set(titles).size).toBe(5);
  });

  it("shows each new chapter in turn, never cuts one short, and waits through a pause", () => {
    const title = createChapterTitle();
    title.update(0, 0);
    expect(title.text).toBe(CHAPTER_TITLES[0]);
    title.update(0, 1000);
    title.update(2, 0); // two chapters arrive while the first is showing
    expect(title.text).toBe(CHAPTER_TITLES[0]);
    title.update(2, 0); // paused: no time passes
    expect(title.text).toBe(CHAPTER_TITLES[0]);
    title.update(2, TITLE_MS);
    title.update(2, 0);
    expect(title.text).toBe(CHAPTER_TITLES[1]);
    title.update(2, TITLE_MS);
    title.update(2, 0);
    expect(title.text).toBe(CHAPTER_TITLES[2]);
    title.update(1, TITLE_MS); // a lower chapter is ignored: it only moves forward
    title.update(1, 0);
    expect(title.text).toBe("");
    expect(title.opacity).toBe(0);
  });
});

describe("the plush, Punch's anchor (view)", () => {
  it("is drawn over the ragdoll's parts in soft shapes, glows when left behind, and his arms follow how he holds it", async () => {
    const { engine, scene, physics, dispose } = await createHeadlessScene();
    allowRawCubeTextures(engine);
    const looks = createLooks(scene, { textureSize: 8 });
    const world = createWorld(scene, physics, { seed: 1 });
    const plush = createPlush(scene, looks, world.plush);
    expect(plush.fromModel).toBe(false);
    expect(plush.meshes.length).toBeGreaterThan(8);
    for (const part of PARTS) {
      expect(world.plush[part.name].isVisible).toBe(false); // the sim's body is hidden under the look
      expect(plush.meshes.some((m) => m.parent?.parent === world.plush[part.name])).toBe(true);
    }
    const fur = plush.meshes[0]!.material as PBRMaterial;
    const before = fur.emissiveColor.r;
    for (let t = 0; t < 3000; t += 16) plush.update(true, t);
    expect(fur.emissiveColor.r).toBeGreaterThan(before + 0.05); // left behind: it glows
    for (let t = 3000; t < 8000; t += 16) plush.update(false, t);
    expect(fur.emissiveColor.r).toBeCloseTo(before, 2);

    const arm = () => ({ rotation: new Vector3() });
    const model = { armL: arm(), armR: arm() } as unknown as MonkeyModel;
    const holding = createHolding();
    for (let i = 0; i < 120; i++) holding.update(model, { held: true, pose: "hand", at: { x: 0, y: 0, z: 0 }, waiting: false }, 16, 0);
    expect(model.armR.rotation.x).toBeCloseTo(ARM_POSES.hand.armR[0], 3); // his right hand carries it
    for (let i = 0; i < 120; i++) holding.update(model, { held: false, pose: "one-arm", at: { x: 0, y: 0, z: 0 }, waiting: false }, 16, 0.4);
    expect(model.armR.rotation.x).toBeCloseTo(ARM_POSES.free.armR[0], 3); // set down: his arms are free
    expect(model.armL.rotation.x).toBeCloseTo(ARM_POSES.free.armL[0] + 0.4, 3); // and the left one grooms
    holding.reset();
    expect(poseEase(0)).toBe(0);
    expect(poseEase(10_000)).toBeCloseTo(1);
    plush.dispose();
    world.dispose();
    dispose();
  });
});
