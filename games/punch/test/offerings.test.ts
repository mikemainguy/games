import { GlowLayer, type InstancedMesh, type Mesh } from "@babylonjs/core";
import { allowRawCubeTextures } from "@g/materials/testing";
import { createHeadlessScene } from "@g/testing";
import { describe, expect, it } from "vitest";
import { lanternLight } from "../src/view/ending";
import { BLOOM, PANELS, PROFILE, createLanternKit, washiPixels } from "../src/view/lanternMesh";
import { createLooks } from "../src/view/looks";
import { APPEAR_MS, CLUSTERS, FAREWELL, LEDGE_RADIUS, LEDGE_TOP, OFFERING_SCALE, createOfferings, offeringLayout } from "../src/view/offerings";

describe("the flowers and fruit along the wall", () => {
  it("lie in clusters round the whole wall, each a bouquet with fruit, the same every visit", () => {
    const layout = offeringLayout();
    expect(layout).toHaveLength(CLUSTERS);
    expect(offeringLayout()).toEqual(layout);
    expect(FAREWELL).toBe(4); // Chapter V
    for (const c of layout) {
      expect(c.items[0]!.kind).toBe("bouquet");
      expect(c.items.filter((i) => ["mikan", "persimmon", "apple"].includes(i.kind)).length).toBeGreaterThanOrEqual(2);
      for (const { at } of c.items) expect(Math.abs(at[2]) * OFFERING_SCALE).toBeLessThan(0.15); // on the ledge, not over its edge
    }
    const gaps = layout.map((c, i) => (layout[(i + 1) % CLUSTERS]!.angle - c.angle + Math.PI * 2) % (Math.PI * 2));
    expect(Math.max(...gaps)).toBeLessThan(0.7); // no long bare stretch of wall
  });

  it("grow in when shown, stand on the low wall or the pit's cap, and lift away with the wall between the camera and the pit", async () => {
    const { engine, scene, dispose } = await createHeadlessScene();
    allowRawCubeTextures(engine);
    const looks = createLooks(scene, { textureSize: 8 });
    const offerings = createOfferings(scene, looks);
    offerings.update(false, false, 100);
    expect(offerings.root.isEnabled()).toBe(false);
    offerings.update(true, false, APPEAR_MS / 2);
    expect(offerings.root.isEnabled()).toBe(true);
    expect(offerings.shown).toBeGreaterThan(0);
    expect(offerings.shown).toBeLessThan(1);
    offerings.update(true, false, APPEAR_MS);
    expect(offerings.shown).toBe(1);
    expect(offerings.root.position.y).toBe(LEDGE_TOP.ground);
    const first = scene.getTransformNodeByName("offerings-0")!;
    expect(Math.hypot(first.position.x, first.position.z)).toBeCloseTo(LEDGE_RADIUS);
    expect(first.scaling.x).toBeCloseTo(OFFERING_SCALE);

    offerings.update(true, true, 16, { x: 0, z: 0 });
    expect(offerings.root.position.y).toBe(LEDGE_TOP.pit);
    expect(first.isEnabled(false)).toBe(true);
    const angle = offeringLayout()[0]!.angle;
    offerings.update(true, true, 16, { x: Math.cos(angle) * 20, z: Math.sin(angle) * 20 }); // the camera outside, behind it
    expect(first.isEnabled(false)).toBe(false);
    const across = offeringLayout()[CLUSTERS / 2]!.angle;
    expect(scene.getTransformNodeByName(`offerings-${CLUSTERS / 2}`)!.isEnabled(false)).toBe(Math.abs(across - angle) > 1);

    offerings.reset();
    expect(offerings.root.isEnabled()).toBe(false);
    offerings.dispose();
    dispose();
  });
});

describe("the paper sky lanterns", () => {
  it("are a rounded paper body narrowing to an open mouth, with panel seams and more light near the flame", () => {
    expect(PROFILE[0]![0]).toBe(0); // closed at the top
    expect(PROFILE.at(-1)![1]).toBe(0); // open at the bottom
    const widest = Math.max(...PROFILE.map(([r]) => r));
    expect(PROFILE.at(-1)![0]).toBeLessThan(widest);
    const px = washiPixels(64);
    const at = (x: number, y: number) => px[(y * 64 + x) * 4]!;
    expect(at(60, 30)).toBeGreaterThan(at(3, 30)); // the mouth end is brighter than the top
    const row = (y: number) => Array.from({ length: 64 }, (_, x) => at(x, y)).reduce((sum, v) => sum + v, 0);
    expect(row(0)).toBeLessThan(row(Math.round(64 / PANELS / 2)) * 0.85); // a seam runs up the lantern, between panels
  });

  it("flicker each on its own, never out, and fade into the sky as they reach the top", () => {
    const samples = Array.from({ length: 200 }, (_, i) => lanternLight(i / 30, 1.3, 0));
    expect(Math.min(...samples)).toBeGreaterThan(0.6);
    expect(Math.max(...samples)).toBeLessThanOrEqual(1);
    expect(Math.max(...samples) - Math.min(...samples)).toBeGreaterThan(0.1);
    expect(lanternLight(1, 0, 0)).not.toBeCloseTo(lanternLight(1, 2, 0), 3);
    expect(lanternLight(1, 0, 1)).toBe(0);
  });

  it("are instances of three meshes, each with its own colour, and only they glow", async () => {
    const { scene, dispose } = await createHeadlessScene();
    const kit = createLanternKit(scene);
    const a = kit.make("a");
    const b = kit.make("b");
    a.light(1, 0);
    b.light(0.5, 1);
    const parts = (n: string) => scene.getMeshByName(`${n}-paper`) as InstancedMesh;
    expect(parts("a").sourceMesh).toBe(kit.sources[0]);
    expect(parts("a").instancedBuffers.color.r).toBeGreaterThan(parts("b").instancedBuffers.color.r);
    expect((scene.getMeshByName("b-flame") as Mesh).isVisible).toBe(true);
    b.light(0, 0);
    expect((scene.getMeshByName("b-flame") as Mesh).isVisible).toBe(false);
    const layer = new GlowLayer("g", scene);
    kit.glowIn(layer);
    const out = BLOOM.rim.clone();
    layer.customEmissiveColorSelector!(parts("a") as unknown as Mesh, undefined as never, undefined as never, out);
    expect(out).toEqual(BLOOM.paper);
    layer.customEmissiveColorSelector!(scene.getMeshByName("a-flame") as Mesh, undefined as never, undefined as never, out);
    expect(out).toEqual(BLOOM.flame);
    a.dispose();
    kit.dispose();
    dispose();
  });
});
