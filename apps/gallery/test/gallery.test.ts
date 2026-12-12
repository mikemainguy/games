import { FreeCamera, InternalTexture, InternalTextureSource, NullEngine, PBRMaterial, Scene, Vector3 } from "@babylonjs/core";
import { PRESET_NAMES } from "@g/materials";
import { describe, expect, it } from "vitest";
import { createGallery } from "../src/gallery";
import { SPACING, layout } from "../src/layout";

describe("layout", () => {
  it("places every preset once, one row per family, centred", () => {
    const slots = layout();
    expect(slots.map((s) => s.name).sort()).toEqual([...PRESET_NAMES].sort());
    const rows = new Map<number, string[]>();
    for (const s of slots) rows.set(s.z, [...(rows.get(s.z) ?? []), s.family]);
    expect(rows.size).toBe(7);
    for (const families of rows.values()) expect(new Set(families).size).toBe(1);
    const metals = slots.filter((s) => s.family === "metallic").map((s) => s.x);
    expect(metals).toEqual([-1.5, -0.5, 0.5, 1.5].map((k) => k * SPACING));
    expect(Math.max(...slots.map((s) => s.z))).toBe(-Math.min(...slots.map((s) => s.z)));
  });
});

describe("smoke: the gallery builds headless", () => {
  it("dresses every preset's meshes, and replaces materials on reseed", () => {
    const engine = new NullEngine();
    // NullEngine has no GL to make the sky's raw cube texture with; stand in an empty one.
    (engine as unknown as { createRawCubeTexture: () => InternalTexture }).createRawCubeTexture = () => {
      const t = new InternalTexture(engine, InternalTextureSource.CubeRaw);
      t.isCube = true;
      return t;
    };
    const scene = new Scene(engine);
    // Tiny textures: generation at full size is covered by @g/materials and is slow on CI.
    const gallery = createGallery(scene, { size: 8 });
    expect(scene.environmentTexture).not.toBeNull();
    for (const slot of gallery.slots) gallery.build(slot.name, 1);
    const sphere = scene.getMeshByName("polishedGold.sphere")!;
    const box = scene.getMeshByName("polishedGold.box")!;
    expect(sphere.material).toBeInstanceOf(PBRMaterial);
    expect(box.material).toBe(sphere.material);
    expect(scene.getMeshByName("neonTube.torus")).not.toBeNull();

    const first = sphere.material!;
    const again = gallery.build("polishedGold", 2);
    expect(sphere.material).toBe(again);
    expect(scene.materials).not.toContain(first);

    expect(gallery.focusOf("marble").x).toBe(gallery.slots.find((s) => s.name === "marble")!.x);
    new FreeCamera("camera", new Vector3(0, 10, -20), scene);
    scene.render();
    engine.dispose();
  });
});
