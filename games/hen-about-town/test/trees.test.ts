import { AssetContainer, MeshBuilder, TransformNode } from "@babylonjs/core";
import { allowRawCubeTextures } from "@g/materials/testing";
import { createHeadlessScene } from "@g/testing";
import { describe, expect, it } from "vitest";
import { LEVEL, type Level, levelProblems } from "../src/levels";
import { MIN_TRUNK, TREE_KINDS, treeShape, trunkHeight } from "../src/levels/treeKinds";
import { TREES } from "../src/sim/layout";
import { createWorld } from "../src/sim/world";
import { createLooks } from "../src/view/looks";
import { createTrees, defaultTurn } from "../src/view/trees";

/** A tree file as the loader gives it: a root with a trunk and a crown. */
function fakeTree(scene: AssetContainer["scene"]) {
  const root = new TransformNode("__root__", scene);
  const trunk = MeshBuilder.CreateCylinder("trunk", { height: 2 }, scene);
  const crown = MeshBuilder.CreateSphere("crown", { diameter: 3 }, scene);
  for (const m of [trunk, crown]) m.parent = root;
  const container = new AssetContainer(scene);
  container.transformNodes.push(root);
  container.meshes.push(trunk, crown);
  container.removeAllFromScene();
  return container;
}

describe("the trees", () => {
  it("every kind is a tree: a trunk, bare to below its top, under a crown", () => {
    for (const [kind, s] of Object.entries(TREE_KINDS)) {
      expect(s.h, kind).toBeGreaterThan(3);
      expect(s.clear, kind).toBeLessThan(s.h / 2);
      expect(s.crown, kind).toBeGreaterThan(1);
      expect(s.trunk, kind).toBeGreaterThan(0);
    }
  });

  it("scale with the level's `scale`, and their trunks reach at least 40% up", () => {
    const s = treeShape("oak", 2);
    expect(s).toEqual({ h: TREE_KINDS.oak.h * 2, trunk: TREE_KINDS.oak.trunk * 2, clear: TREE_KINDS.oak.clear * 2, crown: TREE_KINDS.oak.crown * 2 });
    expect(trunkHeight(s)).toBeCloseTo(0.4 * s.h);
    expect(trunkHeight(treeShape("aspen"))).toBe(TREE_KINDS.aspen.clear);
  });

  it("day 1 has them, and none grows through a building or on someone's spot", () => {
    expect(TREES.length).toBeGreaterThan(10);
    expect(levelProblems(LEVEL)).toEqual([]);
    const bad: Level = {
      ...LEVEL,
      trees: [
        { kind: "oak", at: LEVEL.buildings[0]!.at },
        { kind: "pine", at: { x: LEVEL.start.x + 0.5, z: LEVEL.start.z } },
        { kind: "ash", at: { x: 100, z: 100 }, scale: 0 },
      ],
    };
    expect(levelProblems(bad)).toEqual([
      `tree 1 (oak) grows through ${LEVEL.buildings[0]!.name}`,
      "Mabel's start is in tree 2 (pine)'s trunk",
      "tree 3 (ash) has scale 0: it must be more than 0",
    ]);
  });

  it("have solid trunks, never thinner than a sapling's, and no body in their crowns", async () => {
    const { scene, physics, dispose } = await createHeadlessScene();
    const world = createWorld(scene, physics, { seed: 1 });
    expect(world.trunks).toHaveLength(TREES.length);
    world.trunks.forEach((trunk, i) => {
      const t = TREES[i]!;
      const s = treeShape(t.kind, t.scale);
      expect(trunk.physicsBody, trunk.name).toBeDefined();
      expect(trunk.isVisible).toBe(false);
      expect(trunk.position.x).toBe(t.at.x);
      expect(trunk.position.z).toBe(t.at.z);
      const box = trunk.getBoundingInfo().boundingBox.extendSize;
      expect(box.y * 2).toBeCloseTo(trunkHeight(s));
      expect(box.x).toBeGreaterThanOrEqual(MIN_TRUNK - 1e-6);
    });
    world.dispose();
    expect(scene.getMeshByName("trunk 1")).toBeNull();
    dispose();
  });

  it("grow from their files, each turned its own way, or from shapes without them", async () => {
    const { engine, scene, dispose } = await createHeadlessScene();
    allowRawCubeTextures(engine);
    const looks = createLooks(scene, { textureSize: 8 });
    const trees = [
      { kind: "oak" as const, at: { x: 1, z: 2 }, scale: 1.5 },
      { kind: "pine" as const, at: { x: 5, z: 6 }, turn: 90 },
    ];
    const made = createTrees(scene, trees, { oak: fakeTree(scene) }, looks);
    const oak = scene.getTransformNodeByName("tree 1")!;
    expect(oak.position.x).toBe(1);
    expect(oak.scaling.x).toBe(1.5);
    expect(oak.rotation.y).toBeCloseTo((defaultTurn(0) * Math.PI) / 180);
    expect(oak.getChildMeshes().length).toBe(2);
    expect(oak.getChildMeshes().every((m) => m.isPickable && m.receiveShadows)).toBe(true);
    const pine = scene.getTransformNodeByName("tree 2")!;
    expect(pine.rotation.y).toBeCloseTo(Math.PI / 2);
    const crown = scene.getMeshByName("tree 2 crown")!;
    const s = treeShape("pine");
    expect(crown.scaling.y).toBeCloseTo(s.h - s.clear);
    expect(crown.isPickable).toBe(true);
    expect(defaultTurn(1)).not.toBe(defaultTurn(2));
    made.dispose();
    expect(scene.getTransformNodeByName("tree 1")).toBeNull();
    expect(scene.getMeshByName("tree 2 crown")).toBeNull();
    dispose();
  });
});
