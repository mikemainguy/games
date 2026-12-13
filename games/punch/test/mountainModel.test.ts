import { existsSync, readFileSync } from "node:fs";
import { AssetContainer, LoadAssetContainerAsync, MeshBuilder, PointLight, Ray, SpotLight, TransformNode, Vector3 } from "@babylonjs/core";
import "@babylonjs/loaders/glTF";
import { allowRawCubeTextures } from "@g/materials/testing";
import { createHeadlessScene } from "@g/testing";
import { describe, expect, it } from "vitest";
import { groundAt } from "../src/sim/layout";
import { createWorld } from "../src/sim/world";
import { LAMP_INTENSITY, createMountainModel } from "../src/view/mountainModel";
import { createView } from "../src/view/view";

/** A stand-in for the GLB: a rock with a marker child one metre east, a spotlight and a point lamp, under one root. */
function fakeMountain(scene: Parameters<typeof createMountainModel>[0]) {
  const container = new AssetContainer(scene);
  const root = new TransformNode("__root__", scene);
  const rock = MeshBuilder.CreateBox("mountain-rock", { size: 1 }, scene);
  const marker = new TransformNode("marker", scene);
  marker.position.x = 1;
  const spot = new SpotLight("lamp-railing-1", Vector3.Zero(), Vector3.Down(), 1, 1, scene);
  const point = new PointLight("lamp-shelter", Vector3.Zero(), scene);
  point.metadata = { gltf: { extras: { range: 3 } } };
  for (const node of [rock, marker, spot, point]) node.parent = root;
  scene.removeMesh(rock);
  scene.removeTransformNode(root);
  scene.removeTransformNode(marker);
  scene.removeLight(spot);
  scene.removeLight(point);
  container.meshes.push(rock);
  container.transformNodes.push(root, marker);
  container.lights.push(spot, point);
  container.rootNodes.push(root);
  return { container, rock, marker, spot, point };
}

describe("Monkey Mountain's sculpted model (?enclosure=2, iss-jzygpb2)", () => {
  it("stands over Monkey Mountain turned with the layout, hides the plain rock it draws, and stays away from v1", async () => {
    const { engine, scene, physics, dispose } = await createHeadlessScene();
    allowRawCubeTextures(engine);
    const view = createView(scene, { textureSize: 8, glow: false });
    const { container, marker, spot, point } = fakeMountain(scene);
    const model = createMountainModel(scene, container);

    const v1 = createWorld(scene, physics, { seed: 1 });
    view.dress(v1);
    model.dress(v1);
    expect(scene.getTransformNodeByName("mountain-model")!.isEnabled()).toBe(false);
    v1.dispose();

    const world = createWorld(scene, physics, { seed: 3, enclosure: 2 });
    view.dress(world);
    model.dress(world);
    expect(scene.getTransformNodeByName("mountain-model")!.isEnabled()).toBe(true);
    const turn = world.layout.turn;
    const at = marker.getAbsolutePosition();
    expect(at.x).toBeCloseTo(Math.cos(turn)); // (1, 0) turned like the layout's points
    expect(at.z).toBeCloseTo(Math.sin(turn));
    world.layout.slabs.forEach((slab, i) => expect(world.terrain.slabs[i]!.isVisible).toBe(slab.kind !== "rock"));
    for (const boulder of world.terrain.perches) expect(boulder.isVisible).toBe(false);

    model.light(0);
    expect(spot.isEnabled()).toBe(false); // off by day
    model.light(1);
    expect(spot.isEnabled()).toBe(true);
    expect(spot.intensity).toBe(LAMP_INTENSITY.spot);
    expect(point.intensity).toBe(LAMP_INTENSITY.point);
    expect(point.range).toBe(3); // from the GLB's extras
    expect(spot.includedOnlyMeshes.map((m) => m.name)).toEqual(["mountain-rock"]);
    world.dispose();
    dispose();
  });

  // The real model isn't in git (binary assets go to R2, dec-d1w07s3): this runs where it's been copied in.
  const glb = new URL("../public/models/monkey-mountain.glb", import.meta.url);
  it.skipIf(!existsSync(glb))("matches the sim's ground where the troop lives and Punch remembers", async () => {
    const { scene, physics, dispose } = await createHeadlessScene();
    const container = await LoadAssetContainerAsync(new Uint8Array(readFileSync(glb)), scene, { pluginExtension: ".glb" });
    expect(container.lights.map((l) => l.name).sort()).toEqual(["lamp-railing-1", "lamp-railing-2", "lamp-shelter"]);
    const model = createMountainModel(scene, container);
    const world = createWorld(scene, physics, { seed: 5, enclosure: 2 });
    model.dress(world);
    const rock = container.meshes.filter((m) => m.name.startsWith("mountain-rock"));
    for (const m of rock) m.computeWorldMatrix(true);
    const top = (x: number, z: number) => {
      const hit = scene.pickWithRay(new Ray(new Vector3(x, 10, z), Vector3.Down(), 20), (m) => rock.includes(m as never));
      return hit?.hit ? hit.pickedPoint!.y : 0;
    };
    for (const spot of [...world.layout.homes, ...world.layout.memories]) {
      expect(Math.abs(top(spot.x, spot.z) - groundAt(world.layout, spot.x, spot.z))).toBeLessThan(0.03);
    }
    world.dispose();
    dispose();
  });
});
