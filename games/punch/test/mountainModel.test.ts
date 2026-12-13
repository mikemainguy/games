import { existsSync, readFileSync } from "node:fs";
import { ArcRotateCamera, AssetContainer, LoadAssetContainerAsync, MeshBuilder, PointLight, Ray, SpotLight, TransformNode, Vector3 } from "@babylonjs/core";
import "@babylonjs/loaders/glTF";
import { allowRawCubeTextures } from "@g/materials/testing";
import { createHeadlessScene } from "@g/testing";
import { describe, expect, it } from "vitest";
import { groundAt } from "../src/sim/layout";
import { createWorld } from "../src/sim/world";
import { LAMP_INTENSITY, PIT_DEPTH, SIGHTLINE, WALL_FACE, createMountainModel, sightBlocked } from "../src/view/mountainModel";
import { createView } from "../src/view/view";

/** A stand-in for the GLB: rock with a marker one metre east, a floor, two wall segments (nodes over their meshes) east and west, and lamps. */
function fakeMountain(scene: Parameters<typeof createMountainModel>[0]) {
  const container = new AssetContainer(scene);
  const root = new TransformNode("__root__", scene);
  const rock = MeshBuilder.CreateBox("mountain-rock", { size: 1 }, scene);
  const floor = MeshBuilder.CreateGround("enclosure-floor", { width: 2, height: 2 }, scene);
  const marker = new TransformNode("marker", scene);
  marker.position.x = 1;
  const segment = (name: string, x: number) => {
    const node = new TransformNode(name, scene);
    const part = MeshBuilder.CreateBox(`${name}_primitive0`, { size: 1 }, scene);
    part.position.set(x, 1.5, 0);
    part.parent = node;
    node.parent = root;
    scene.removeMesh(part);
    scene.removeTransformNode(node);
    container.meshes.push(part);
    container.transformNodes.push(node);
    return part;
  };
  const east = segment("pit-wall-00", 13.3);
  const west = segment("pit-wall-01", -13.3);
  const spot = new SpotLight("lamp-railing-1", Vector3.Zero(), Vector3.Down(), 1, 1, scene);
  const point = new PointLight("lamp-shelter", Vector3.Zero(), scene);
  point.metadata = { gltf: { extras: { range: 3 } } };
  for (const node of [rock, floor, marker, spot, point]) node.parent = root;
  for (const m of [rock, floor]) scene.removeMesh(m);
  scene.removeTransformNode(root);
  scene.removeTransformNode(marker);
  scene.removeLight(spot);
  scene.removeLight(point);
  container.meshes.push(rock, floor);
  container.transformNodes.push(root, marker);
  container.lights.push(spot, point);
  container.rootNodes.push(root);
  return { container, rock, marker, spot, point, east, west };
}

describe("Monkey Mountain's sculpted model (?enclosure=2, iss-jzygpb2)", () => {
  it("stands over Monkey Mountain turned with the layout, hides the plain rock it draws, and stays away from v1", async () => {
    const { engine, scene, physics, dispose } = await createHeadlessScene();
    allowRawCubeTextures(engine);
    const view = createView(scene, { textureSize: 8, glow: false });
    const { container, marker, spot, point, east, west } = fakeMountain(scene);
    const model = createMountainModel(scene, container);

    const v1 = createWorld(scene, physics, { seed: 1 });
    view.dress(v1);
    model.dress(v1);
    expect(scene.getTransformNodeByName("mountain-model")!.isEnabled()).toBe(false);
    const decor = scene.getTransformNodeByName("decor")!;
    expect(decor.position.y).toBe(0); // v1 keeps its fence and meadow on the ground
    expect(scene.getMeshByName("meadow")!.isVisible).toBe(true);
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
    expect(world.terrain.ground.isVisible).toBe(false); // the GLB's dirt floor stands in for the sim's
    expect(decor.position.y).toBe(PIT_DEPTH); // the trees stand up at the visitors' level
    expect(scene.getMeshByName("meadow")!.isVisible).toBe(false);
    expect(scene.getMeshByName("fence-0")!.isVisible).toBe(false);

    // A camera outside the wall, low, looking in at a monkey near it: the nudge tips it up to see over the wall.
    east.computeWorldMatrix(true);
    const side = east.getBoundingInfo().boundingBox.centerWorld;
    const bearing = Math.atan2(side.z, side.x);
    const focus = new TransformNode("focus", scene); // the view's camera follows a node over Punch, as here
    focus.position.set(Math.cos(bearing) * 10, 0.3, Math.sin(bearing) * 10);
    const camera = new ArcRotateCamera("cam", bearing, 1.35, 12, Vector3.Zero(), scene);
    camera.lockedTarget = focus;
    camera.lowerBetaLimit = 0.35;
    const nudge = model.nudge(camera);
    const over = nudge({ alpha: bearing, beta: 1.35 });
    expect(over.alpha).toBe(bearing);
    expect(over.beta).toBeLessThan(1.35);
    expect(sightBlocked(focus.position, over.alpha, over.beta, 12)).toBe(false);
    const reach = (WALL_FACE - 10) / (12 * Math.sin(over.beta)); // where the sightline crosses the wall
    expect(0.3 + reach * 12 * Math.cos(over.beta)).toBeGreaterThanOrEqual(SIGHTLINE - 0.05);
    expect(camera.beta).toBe(1.35); // a nudge only answers: the camera, and the player's angles, are the rig's
    Object.assign(camera, over);
    camera.getViewMatrix(true);
    model.update(0, camera); // the railing between the camera and the pit lifts away
    expect(east.isVisible).toBe(false);
    expect(west.isVisible).toBe(true);
    // Punch right at the wall's foot, the camera behind him outside: no tilt clears it, so the nudge swings round.
    focus.position.set(Math.cos(bearing) * 12.7, 0.3, Math.sin(bearing) * 12.7);
    expect(sightBlocked(focus.position, bearing, 0.35, 12)).toBe(true);
    const round = nudge({ alpha: bearing, beta: 1.2 });
    expect(sightBlocked(focus.position, round.alpha, round.beta, 12)).toBe(false);
    expect(round.alpha).not.toBeCloseTo(bearing);
    const inside = new ArcRotateCamera("inside", 0, 1, 5, new Vector3(0, 0.3, 0), scene);
    inside.getViewMatrix(true);
    model.update(0, inside); // the camera inside the wall: all of it stands
    expect(model.nudge(inside)({ alpha: 0, beta: 1 })).toEqual({ alpha: 0, beta: 1 }); // and nothing needs nudging
    expect(east.isVisible).toBe(true);
    model.update(0, inside);
    expect(spot.isEnabled()).toBe(false); // off by day
    model.update(1, inside);
    expect(spot.isEnabled()).toBe(true);
    expect(spot.intensity).toBe(LAMP_INTENSITY.spot);
    expect(point.intensity).toBe(LAMP_INTENSITY.point);
    expect(point.range).toBe(3); // from the GLB's extras
    expect(spot.includedOnlyMeshes.map((m) => m.name).sort()).toEqual(["enclosure-floor", "mountain-rock"]);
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
    // Cutting away segment 00 (the one the others instance) must leave the rest of the wall drawn.
    const first = scene.getMeshByName("pit-wall-00_primitive0")!;
    first.computeWorldMatrix(true);
    const c = first.getBoundingInfo().boundingBox.centerWorld;
    const camera = new ArcRotateCamera("look", Math.atan2(c.z, c.x), 1, 22, Vector3.Zero(), scene);
    scene.activeCamera = camera;
    camera.getViewMatrix(true);
    model.update(0, camera);
    scene.render();
    const drawn = new Set<string>();
    const active = scene.getActiveMeshes();
    for (let i = 0; i < active.length; i++) drawn.add(active.data[i]!.name);
    expect(first.isVisible).toBe(false);
    expect([...drawn].filter((n) => /^pit-wall-\d+_primitive0$/.test(n)).length).toBeGreaterThan(12);
    world.dispose();
    dispose();
  });
});
