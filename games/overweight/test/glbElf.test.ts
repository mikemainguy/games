import { Animation, AnimationGroup, AssetContainer, MeshBuilder, type Scene, TransformNode } from "@babylonjs/core";
import { createHeadlessScene } from "@g/testing";
import { describe, expect, it } from "vitest";
import { IDLE } from "../src/sim/input";
import { createWorld } from "../src/sim/world";
import { ELF_CLIPS, type ElfPose, clipFor, clipRate, createClipChooser } from "../src/view/elfClips";
import { FEET_BELOW, glbElfLook } from "../src/view/glbElf";
import { createView } from "../src/view/view";

const still: ElfPose = { moving: false, speed: 0, holding: false, grounded: true };
const walking: ElfPose = { ...still, moving: true, speed: 3.2 };

describe("which clip the elf plays", () => {
  it("idles, walks, carries, and jumps when airborne with empty hands", () => {
    expect(clipFor(still)).toBe("Idle");
    expect(clipFor(walking)).toBe("Walk");
    expect(clipFor({ ...still, holding: true })).toBe("Carry");
    expect(clipFor({ ...walking, holding: true })).toBe("CarryWalk");
    expect(clipFor({ ...still, grounded: false })).toBe("Jump");
    expect(clipFor({ ...still, grounded: false, holding: true })).toBe("Carry"); // arms stay up under the load
  });

  it("plays the walks at the ground speed, within limits, and the rest as authored", () => {
    expect(clipRate("Walk", 3.2)).toBe(1);
    expect(clipRate("CarryWalk", 0.4)).toBe(0.5);
    expect(clipRate("Walk", 20)).toBe(1.6);
    expect(clipRate("Idle", 3)).toBe(1);
  });

  it("grabs on picking up and tosses on letting go, each for its length, then goes back", () => {
    const choose = createClipChooser({ Grab: 0.4, Toss: 0.6 });
    expect(choose.next(still, 0)).toEqual({ clip: "Idle", restart: false });
    expect(choose.next({ ...still, holding: true }, 1)).toEqual({ clip: "Grab", restart: true });
    expect(choose.next({ ...still, holding: true }, 1.2)).toEqual({ clip: "Grab", restart: false });
    expect(choose.next({ ...still, holding: true }, 1.4)).toEqual({ clip: "Carry", restart: false });
    expect(choose.next(walking, 2)).toEqual({ clip: "Toss", restart: true });
    expect(choose.next(walking, 2.6)).toEqual({ clip: "Walk", restart: false });
  });

  it("starts Jump from the top on leaving the ground, and skips one-shots the file lacks", () => {
    const choose = createClipChooser({});
    expect(choose.next({ ...still, grounded: false }, 0)).toEqual({ clip: "Jump", restart: false }); // falling in at the start
    expect(choose.next(still, 0.5).clip).toBe("Idle");
    expect(choose.next({ ...still, grounded: false }, 1)).toEqual({ clip: "Jump", restart: true });
    expect(choose.next({ ...still, grounded: false }, 1.1)).toEqual({ clip: "Jump", restart: false });
    expect(choose.next({ ...still, holding: true }, 2)).toEqual({ clip: "Carry", restart: false }); // no Grab clip
  });
});

/** A tiny rigged elf, like a loaded elf.glb: a box on a hips node under a root, one clip per name in ELF_MODEL.md. */
function fakeElfGlb(scene: Scene, clips: readonly string[] = ELF_CLIPS) {
  const root = new TransformNode("__root__", scene);
  const hips = new TransformNode("Hips", scene);
  hips.parent = root;
  const tunic = MeshBuilder.CreateBox("Elf_Body", { width: 0.5, height: 0.9, depth: 0.4 }, scene);
  tunic.position.y = 0.45;
  tunic.parent = hips;
  const container = new AssetContainer(scene);
  container.transformNodes.push(root, hips);
  container.meshes.push(tunic);
  for (const name of clips) {
    const a = new Animation(`${name}.y`, "position.y", 60, Animation.ANIMATIONTYPE_FLOAT, Animation.ANIMATIONLOOPMODE_CYCLE);
    a.setKeys([
      { frame: 0, value: 0 },
      { frame: 30, value: 0.1 },
    ]);
    const g = new AnimationGroup(name, scene);
    g.addTargetedAnimation(a, hips);
    container.animationGroups.push(g);
  }
  container.removeAllFromScene();
  return container;
}

const weights = (scene: Scene) => Object.fromEntries(scene.animationGroups.map((g) => [g.name.replace(/^elf /, ""), g.weight]));

describe("the rigged elf", () => {
  it("stands its feet below the sim elf's centre, turns with it, and cross-fades two clips at most", async () => {
    const { scene, dispose } = await createHeadlessScene();
    const elf = glbElfLook(scene, fakeElfGlb(scene));
    expect(scene.getMeshByName("elf Elf_Body")?.isPickable).toBe(false);
    elf.place({ x: 1, y: 0.37, z: 0 }, Math.PI / 2, still, 0.98);
    elf.root.computeWorldMatrix(true);
    expect(elf.root.position.x).toBe(1);
    expect(elf.root.rotation.y).toBeCloseTo(Math.PI / 2);
    expect(scene.getTransformNodeByName("elf body")?.position.y).toBe(-FEET_BELOW);
    expect(weights(scene).Idle).toBe(1);

    for (let t = 1; t <= 1.1; t += 0.02) elf.place({ x: 1, y: 0.37, z: 0 }, 0, walking, t);
    const mid = weights(scene);
    expect(mid.Walk).toBeGreaterThan(0.5);
    expect((mid.Walk ?? 0) + (mid.Idle ?? 0)).toBeCloseTo(1); // Babylon blends bones right only when two clips share exactly 1
    expect(Object.values(mid).filter((w) => w > 0)).toHaveLength(2);
    for (let t = 1.1; t <= 2; t += 0.02) elf.place({ x: 1, y: 0.37, z: 0 }, 0, walking, t);
    expect(weights(scene)).toMatchObject({ Walk: 1, Idle: 0 });

    // A pick-up plays Grab once (0.5 s here), stopping on its last frame, then Carry.
    for (let t = 2; t <= 2.3; t += 0.02) elf.place({ x: 1, y: 0.37, z: 0 }, 0, { ...still, holding: true }, t);
    expect(weights(scene).Grab).toBeGreaterThan(0.9);
    for (let t = 2.3; t <= 3.5; t += 0.02) elf.place({ x: 1, y: 0.37, z: 0 }, 0, { ...still, holding: true }, t);
    expect(weights(scene).Carry).toBe(1);
    expect(scene.getAnimationGroupByName("elf Grab")?.animatables[0]?.paused).toBe(true);

    elf.show("wrapped");
    expect(scene.getMeshByName("elf Elf_Body")?.isEnabled()).toBe(false);
    expect(scene.getMeshByName("wrapped elf")?.isEnabled()).toBe(true);
    elf.dispose();
    expect(scene.animationGroups).toHaveLength(0); // its copies of the clips go with it; the file keeps its own
    dispose();
  });

  it("falls back to Idle or Carry for a clip the file lacks", async () => {
    const { scene, dispose } = await createHeadlessScene();
    const elf = glbElfLook(scene, fakeElfGlb(scene, ["Idle", "Carry"]));
    for (let t = 0; t <= 1; t += 0.02) elf.place({ x: 0, y: 0, z: 0 }, 0, walking, t);
    expect(weights(scene).Idle).toBe(1);
    for (let t = 1; t <= 2; t += 0.02) elf.place({ x: 0, y: 0, z: 0 }, 0, { ...walking, holding: true }, t);
    expect(weights(scene).Carry).toBe(1);
    elf.dispose();
    dispose();
  });

  it("is what the view draws when given the file, following the sim's elf", async () => {
    const { scene, physics, dispose } = await createHeadlessScene();
    const view = createView(scene, { elf: fakeElfGlb(scene) });
    const world = createWorld(scene, physics, { seed: 1 });
    view.watch(world);
    for (let t = 0; t < 30; t++) {
      world.step(t, { ...IDLE, x: 1 });
      view.frame(world, t / 60);
    }
    expect(view.elf.root.position.x).toBeCloseTo(world.elf.mesh.position.x);
    expect(scene.getMeshByName("elf Elf_Body")).toBeTruthy();
    expect(scene.getMeshByName("head")).toBeNull(); // no primitive elf as well
    world.dispose();
    dispose();
  });
});
