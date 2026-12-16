import { Animation, AnimationGroup, AssetContainer, Material, MeshBuilder, PBRMaterial, TransformNode } from "@babylonjs/core";
import { createFixedStepper } from "@g/core";
import { allowRawCubeTextures } from "@g/materials/testing";
import { createGameLoop } from "@g/render";
import { TEST_STEP_MS, createHeadlessScene } from "@g/testing";
import { describe, expect, it } from "vitest";
import { createWorld } from "../src/sim/world";
import { CUTOFF, cutOut } from "../src/view/animalModel";
import { HEN_CLIPS } from "../src/view/henView";
import { FLAT, createView } from "../src/view/view";
import { DAY_ROUTE, routePlayer } from "./player";
import { fakeVehicle } from "./fakeVehicle";

/** A tiny rigged model, like a loaded GLB: a 1 m box under a root, wing bones, and one clip per name. */
function fakeGlb(scene: AssetContainer["scene"], clips: string[]) {
  const root = new TransformNode("__root__", scene);
  const body = MeshBuilder.CreateBox("body", { size: 1 }, scene);
  body.position.y = 0.5;
  body.parent = root;
  const container = new AssetContainer(scene);
  const wings = ["CHICKEN_-L-UpperArm", "CHICKEN_-R-UpperArm"].map((bone) => Object.assign(new TransformNode(bone, scene), { parent: root }));
  const head = Object.assign(new TransformNode("CHICKEN_-Head", scene), { parent: root });
  head.position.set(0, 0.8, 0.2);
  const beak = Object.assign(new TransformNode("Beak", scene), { parent: head });
  beak.position.set(0, 0, 0.1);
  container.transformNodes.push(root, ...wings, head, beak);
  container.meshes.push(body);
  for (const name of clips) {
    const a = new Animation(`${name}.x`, "position.x", 60, Animation.ANIMATIONTYPE_FLOAT, Animation.ANIMATIONLOOPMODE_CYCLE);
    a.setKeys([{ frame: 0, value: 0 }, { frame: 30, value: 0.1 }]);
    const g = new AnimationGroup(name, scene);
    g.addTargetedAnimation(a, wings[0]!);
    container.animationGroups.push(g);
  }
  container.removeAllFromScene();
  return container;
}

async function run(withModels: boolean) {
  const { engine, scene, physics, dispose } = await createHeadlessScene();
  allowRawCubeTextures(engine);
  const clips = [...new Set(Object.values(HEN_CLIPS))];
  const models = withModels ? { hen: fakeGlb(scene, clips), animals: { rooster: fakeGlb(scene, ["Idle"]), goose: fakeGlb(scene, ["Idle"]) }, vehicles: { car1: fakeVehicle(scene), truck: fakeVehicle(scene) } } : {};
  const view = createView(scene, { textureSize: 8, models, shadows: withModels });
  const world = createWorld(scene, physics, { seed: 2 });
  view.dress(world);
  world.events.on("flap", () => view.hen.flapped());
  const player = routePlayer(DAY_ROUTE);
  let flapped = false;
  const loop = createGameLoop({
    scene,
    stepper: createFixedStepper({ stepMs: TEST_STEP_MS }),
    step: (tick) => {
      const input = player(world);
      flapped ||= tick === 90;
      world.step(tick, { ...input, flap: tick === 90 || (tick > 90 && tick < 130) });
    },
    onFrame: ({ steps }) => view.animate(world, steps * TEST_STEP_MS, 0),
  });
  for (let i = 0; i < 600; i++) loop.frame(TEST_STEP_MS);
  view.puff(world.hen.feet());
  for (let i = 0; i < 100; i++) loop.frame(TEST_STEP_MS);
  const result = {
    henAt: view.hen.model.root.position.clone(),
    sim: world.hen.mesh.position.clone(),
    vehicles: scene.transformNodes.filter((n) => n.name.startsWith("vehicle ")).length,
    simVehicles: world.vehicles.length,
    hidden: world.boxes.filter(({ box }) => box.kind === "bound").every(({ mesh }) => !mesh.isVisible),
    flapped,
    shadowCasters: scene.lights.find((l) => l.name === "sun")?.getShadowGenerator()?.getShadowMap()?.renderList?.length ?? 0,
  };
  view.dress(createWorld(scene, physics, { seed: 3 })); // a new day replaces the old one's town
  view.dispose();
  dispose();
  return result;
}

describe("an animal's materials", () => {
  it("draws a chicken's blended body as a cut-out, so it writes depth and can't be seen through; others are left be", async () => {
    const { scene, dispose } = await createHeadlessScene();
    const body = MeshBuilder.CreateBox("body", {}, scene);
    const eye = MeshBuilder.CreateBox("eye", {}, scene);
    body.material = Object.assign(new PBRMaterial("skin", scene), { transparencyMode: Material.MATERIAL_ALPHABLEND });
    eye.material = Object.assign(new PBRMaterial("eye", scene), { transparencyMode: Material.MATERIAL_OPAQUE });
    cutOut([body, eye]);
    const skin = body.material as PBRMaterial;
    expect(skin.transparencyMode).toBe(Material.MATERIAL_ALPHATEST);
    expect(skin.alphaCutOff).toBe(CUTOFF);
    expect(skin.needAlphaBlending()).toBe(false);
    expect(eye.material.transparencyMode).toBe(Material.MATERIAL_OPAQUE);
    dispose();
  });
});

describe("smoke: the whole game renders headless", () => {
  it.each([false, true])("dresses the town and follows the sim through the game loop (models from files: %s)", async (withModels) => {
    const r = await run(withModels);
    expect(r.henAt.x).toBeCloseTo(r.sim.x, 1);
    expect(r.henAt.z).toBeCloseTo(r.sim.z, 1);
    expect(r.sim.z).toBeGreaterThan(-14); // she set off along the route
    expect(r.vehicles).toBe(r.simVehicles);
    expect(r.hidden).toBe(true);
    expect(r.flapped).toBe(true);
    if (withModels) expect(r.shadowCasters).toBeGreaterThan(100);
  });

  it("never casts shadows from the ground or what lies on it", () => {
    for (const name of ["ground", "fields", "Mill Road", "stripe", "errand ring", "the pond water"]) expect(FLAT.test(name), name).toBe(true);
    for (const name of ["coop", "tree 3", "picket"]) expect(FLAT.test(name), name).toBe(false);
  });
});
