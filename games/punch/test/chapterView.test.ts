import { TransformNode } from "@babylonjs/core";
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
import { ARM_POSES, PLUSH_POSES, createPlush, poseEase } from "../src/view/plush";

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
  it("eases between the ways he holds it, from one module", async () => {
    const { engine, scene, dispose } = await createHeadlessScene();
    allowRawCubeTextures(engine);
    const looks = createLooks(scene, { textureSize: 8 });
    const rig = new TransformNode("rig", scene);
    const plush = createPlush(scene, looks, rig, 0.3);
    expect(plush.root.parent).toBe(rig);
    expect(plush.meshes.length).toBeGreaterThan(8);
    expect(plush.meshes.every((m) => m.parent === plush.root)).toBe(true);
    expect(plush.pose).toBe("hug");
    plush.update("lap", 16);
    expect(plush.pose).toBe("lap");
    expect(plush.root.position.y).toBeLessThan(0);
    expect(plush.root.position.y).toBeGreaterThan(PLUSH_POSES.lap.at[1] * 0.3); // eased, not snapped
    for (let i = 0; i < 120; i++) plush.update("lap", 16);
    expect(plush.root.position.y).toBeCloseTo(PLUSH_POSES.lap.at[1] * 0.3, 4);
    expect(plush.root.rotation.x).toBeCloseTo(PLUSH_POSES.lap.tilt[0], 4);
    expect(poseEase(0)).toBe(0);
    expect(poseEase(10_000)).toBeCloseTo(1);
    expect(ARM_POSES["one-arm"].armL).toEqual(ARM_POSES.hug.armL); // one arm keeps holding it
    dispose();
  });
});
