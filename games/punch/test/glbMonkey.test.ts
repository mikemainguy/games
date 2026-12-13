import { Animation, AnimationGroup, AssetContainer, MeshBuilder, PBRMaterial, Skeleton, StandardMaterial, TransformNode } from "@babylonjs/core";
import { allowRawCubeTextures } from "@g/materials/testing";
import { createFixedStepper } from "@g/core";
import { createGameLoop } from "@g/render";
import { TEST_STEP_MS, createHeadlessScene, runTicks } from "@g/testing";
import { describe, expect, it } from "vitest";
import { createWorld } from "../src/sim/world";
import { RUN_FROM, STAND_IN_CLIPS, clipRate, motionFor } from "../src/view/clips";
import { BABY_HEIGHT, BODY_HEIGHT, glbMonkeys } from "../src/view/glbMonkey";
import { createLooks } from "../src/view/looks";
import { createView } from "../src/view/view";
import { befriendAll } from "./bots";

const still = { speed: 0, grounded: true, grooming: false, groomed: false };

describe("which clip a GLB monkey plays", () => {
  it("walks, runs when hurrying or in the air, sits when groomed, grooms, else idles", () => {
    expect(motionFor(still)).toBe("idle");
    expect(motionFor({ ...still, speed: 3.6 })).toBe("walk"); // Punch's walk
    expect(motionFor({ ...still, speed: RUN_FROM })).toBe("run");
    expect(motionFor({ ...still, grounded: false })).toBe("run");
    expect(motionFor({ ...still, grooming: true })).toBe("groom");
    expect(motionFor({ ...still, groomed: true })).toBe("sit");
    expect(motionFor({ ...still, speed: 2, groomed: true })).toBe("walk");
  });

  it("plays locomotion at the ground speed, within limits, and the rest as authored", () => {
    expect(clipRate("walk", 2.4)).toBe(1);
    expect(clipRate("walk", 0.5)).toBe(0.6);
    expect(clipRate("run", 20)).toBe(1.8);
    expect(clipRate("idle", 3)).toBe(1);
  });
});

/** A tiny rigged model, like a loaded GLB: a 2 m tall box under a root, with one clip per stand-in name. */
async function fakeGlb() {
  const headless = await createHeadlessScene();
  const { scene } = headless;
  const root = new TransformNode("__root__", scene);
  const hips = new TransformNode("hips", scene);
  hips.parent = root;
  const fur = MeshBuilder.CreateBox("fur", { width: 1, height: 2, depth: 1 }, scene);
  fur.position.y = 1.2; // its rest pose stands a little above its origin, where the clips put the feet
  fur.parent = hips;
  fur.material = new PBRMaterial("fur", scene);
  const tail = MeshBuilder.CreateBox("tail", { size: 0.2 }, scene);
  tail.position.y = 0.3;
  tail.parent = hips;
  tail.material = new StandardMaterial("tail", scene);
  const spine = new TransformNode("Bip01_Spine", scene); // the bones a turn bends (turnBend.ts)
  spine.parent = hips;
  const head = new TransformNode("Bip01_Head", scene);
  head.parent = spine;
  head.position.z = 0.5;
  const container = new AssetContainer(scene);
  container.transformNodes.push(root, hips, spine, head);
  container.meshes.push(fur, tail);
  container.materials.push(fur.material, tail.material);
  for (const name of [...new Set(Object.values(STAND_IN_CLIPS))]) {
    const a = new Animation(`${name}.y`, "position.y", 60, Animation.ANIMATIONTYPE_FLOAT, Animation.ANIMATIONLOOPMODE_CYCLE);
    a.setKeys([
      { frame: 0, value: 0 },
      { frame: 60, value: 0.1 },
    ]);
    const g = new AnimationGroup(name, scene);
    g.addTargetedAnimation(a, hips);
    container.animationGroups.push(g);
  }
  container.removeAllFromScene();
  return { ...headless, container };
}

describe("GLB monkeys (?monkeys=glb)", () => {
  it("copy the file per monkey, scaled to its size, tinted, playing the clip for its motion", async () => {
    const { engine, scene, container, dispose } = await fakeGlb();
    allowRawCubeTextures(engine);
    const looks = createLooks(scene, { textureSize: 8 });
    const baby = new AssetContainer(scene);
    const babyFur = MeshBuilder.CreateBox("babyfur", { size: 1 }, scene);
    babyFur.material = new PBRMaterial("babyfur", scene);
    babyFur.skeleton = new Skeleton("babybones", "babybones", scene);
    baby.meshes.push(babyFur);
    baby.materials.push(babyFur.material);
    baby.skeletons.push(babyFur.skeleton);
    baby.removeAllFromScene();
    const make = glbMonkeys(container, { baby, babyFur: { layers: 2 } });
    const a = make(scene, looks, { name: "a", radius: 0.4, fur: "#7a6a5a" });
    const punch = make(scene, looks, { name: "punch", radius: 0.3, fur: "#a08a72", baby: true });

    expect(a.meshes.map((m) => m.name)).toEqual(["a-fur", "a-tail"]);
    const body = scene.getTransformNodeByName("a-glb")!;
    expect(body.scaling.y).toBeCloseTo((BODY_HEIGHT * 0.4) / 2);
    expect(body.position.y).toBeCloseTo(-0.4); // its origin, where its feet go, at the sim sphere's bottom
    const furMat = a.meshes[0]!.material as PBRMaterial;
    expect(furMat).not.toBe(container.materials[0]); // its own copy, so each monkey's tint is its own
    expect(furMat.albedoColor.r).toBe(1);
    expect(furMat.albedoColor.b).toBeLessThan(1);
    expect((a.meshes[1]!.material as StandardMaterial).diffuseColor.r).toBe(1);
    expect(punch.meshes[0]!.name).toBe("punch-babyfur"); // Punch is drawn from his own file
    expect(punch.meshes.filter((m) => /-fur\d+$/.test(m.name)).length).toBe(2); // with shell fur, and only him
    expect(a.meshes.some((m) => /-fur\d+$/.test(m.name))).toBe(false);
    const punchBody = scene.getTransformNodeByName("punch-glb")!;
    expect(punchBody.scaling.y).toBeCloseTo((BABY_HEIGHT * 0.3) / 1);
    expect(punchBody.position.y).toBeCloseTo(-0.3 + 0.5 * punchBody.scaling.y); // a model reaching below its origin stands on its lowest point
    expect(punch.meshes.length).toBeGreaterThan(2);

    const clip = (motion: keyof typeof STAND_IN_CLIPS) =>
      scene.animationGroups.find((g) => g.name === `a-${STAND_IN_CLIPS[motion]}`)!;
    expect(clip("idle").weight).toBe(1);
    expect(clip("walk").weight).toBe(0);
    for (let i = 0; i < 60; i++) a.drive!({ ...still, speed: 3.6 }, 16);
    expect(clip("walk").weight).toBeGreaterThan(0.99);
    expect(clip("idle").weight).toBeLessThan(0.01);
    expect(clip("walk").speedRatio).toBe(1.5);
    for (let i = 0; i < 60; i++) a.drive!({ ...still, groomed: true }, 16);
    expect(clip("sit").weight).toBeGreaterThan(0.99);

    a.dispose();
    expect(scene.getTransformNodeByName("a-glb")).toBeNull();
    expect(scene.animationGroups.some((g) => g.name.startsWith("a-"))).toBe(false);
    expect(scene.materials).not.toContain(furMat);
    expect(scene.getMeshByName("punch-babyfur")).not.toBeNull(); // the others keep theirs
    punch.dispose();
    dispose();
  });

  it("cope with a file that has no mesh and missing clips: idle only, or nothing at all", async () => {
    const { engine, scene, dispose } = await createHeadlessScene();
    allowRawCubeTextures(engine);
    const looks = createLooks(scene, { textureSize: 8 });
    const empty = new AssetContainer(scene);
    const m = glbMonkeys(empty, { facing: Math.PI })(scene, looks, { name: "e", radius: 0.4, fur: "#000000" });
    expect(scene.getTransformNodeByName("e-glb")!.rotation.y).toBe(Math.PI);
    expect(() => m.drive!({ ...still, speed: 3 }, 16)).not.toThrow();
    m.dispose();
    dispose();
  });

  it("play the whole journey in the view", async () => {
    const { engine, scene, physics, container, dispose } = await fakeGlb();
    allowRawCubeTextures(engine);
    const view = createView(scene, { textureSize: 8, glow: false, monkeys: glbMonkeys(container) });
    const world = createWorld(scene, physics, { seed: 1 });
    view.dress(world);
    const bot = befriendAll();
    const loop = createGameLoop({
      scene,
      stepper: createFixedStepper({ stepMs: TEST_STEP_MS }),
      step: (tick) => world.step(tick, bot(tick, world)),
      onFrame: ({ steps }) => view.animate(world, steps * TEST_STEP_MS),
    });
    for (let i = 0; i < 30; i++) loop.frame(TEST_STEP_MS);
    // Headless (no rendering) until Punch is grooming, then rendered frames: he grooms, the other sits.
    let tick = 30;
    while (world.grooming === undefined) tick = runTicks(1, (t) => world.step(t, bot(t, world)), undefined, tick);
    for (let i = 0; i < 60; i++) loop.frame(TEST_STEP_MS); // time to shuffle out of his way (dec-jkc7g1h), then sit
    const weight = (name: string) => scene.animationGroups.find((g) => g.name === name)!.weight;
    expect(weight(`punch-${STAND_IN_CLIPS.groom}`)).toBeGreaterThan(0.9);
    expect(weight(`monkey-${world.grooming}-${STAND_IN_CLIPS.sit}`)).toBeGreaterThan(0.9);
    expect(scene.getTransformNodeByName("punch-model")!.position.asArray()).toEqual(world.punch.mesh.position.asArray());
    view.dress(world); // a new day makes new copies, and the old ones go
    expect(scene.meshes.filter((m) => m.name === "punch-fur")).toHaveLength(1);
    dispose();
  });
});

describe("a GLB monkey turning", () => {
  it("bends its spine and head into the turn after its clips, and straightens when it stops turning", async () => {
    const { engine, scene, container, dispose } = await fakeGlb();
    allowRawCubeTextures(engine);
    const looks = createLooks(scene, { textureSize: 8 });
    const m = glbMonkeys(container)(scene, looks, { name: "m", radius: 0.4, fur: "#7a6a5a" });
    const head = scene.getTransformNodeByName("m-Bip01_Head")!;
    const spine = scene.getTransformNodeByName("m-Bip01_Spine")!;
    const heading = () => {
      const s = spine.computeWorldMatrix(true) && spine.getAbsolutePosition();
      const h = head.computeWorldMatrix(true) && head.getAbsolutePosition();
      return Math.atan2(h.x - s.x, h.z - s.z);
    };
    const straight = heading();
    const frame = (turn: number) => {
      spine.rotationQuaternion = null; // as the clips would pose it afresh each frame
      head.rotationQuaternion = null;
      m.drive!({ ...still, turn }, 16);
      scene.onAfterAnimationsObservable.notifyObservers(scene);
    };
    for (let i = 0; i < 60; i++) frame(2.6);
    expect(heading() - straight).toBeCloseTo(0.12 * 0.6, 2); // turning right: its spine's share of the bend swings its head round to the right
    for (let i = 0; i < 120; i++) frame(0);
    expect(heading()).toBeCloseTo(straight, 2);
    m.dispose();
    dispose();
  });
});
