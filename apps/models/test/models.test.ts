import {
  Animation,
  AnimationGroup,
  AssetContainer,
  Bone,
  MeshBuilder,
  NullEngine,
  Scene,
  Skeleton,
  StandardMaterial,
  TransformNode,
  Vector3,
} from "@babylonjs/core";
import { afterEach, describe, expect, it } from "vitest";
import { boneNodes, createBoneLines } from "../src/bones";
import { clipInfo, count, describeModel, measure } from "../src/inspect";
import { createPlayer } from "../src/player";

let engine: NullEngine;
afterEach(() => engine?.dispose());

function scene(): Scene {
  engine = new NullEngine();
  return new Scene(engine);
}

/** A three-joint arm: hip at the origin, knee 1 up, foot 1 further, linked to a skeleton like the glTF loader does. */
function rig(s: Scene) {
  const hip = new TransformNode("hip", s);
  const knee = new TransformNode("knee", s);
  knee.parent = hip;
  knee.position.y = 1;
  const foot = new TransformNode("foot", s);
  foot.parent = knee;
  foot.position.y = 1;
  const skeleton = new Skeleton("skin", "skin", s);
  const bHip = new Bone("hip", skeleton);
  const bKnee = new Bone("knee", skeleton, bHip);
  const bFoot = new Bone("foot", skeleton, bKnee);
  bHip.linkTransformNode(hip);
  bKnee.linkTransformNode(knee);
  bFoot.linkTransformNode(foot);
  return { hip, knee, foot, skeleton };
}

function clip(s: Scene, name: string, target: TransformNode, frames: number): AnimationGroup {
  const a = new Animation(`${name}.x`, "position.x", 60, Animation.ANIMATIONTYPE_FLOAT);
  a.setKeys([
    { frame: 0, value: 0 },
    { frame: frames, value: 2 },
  ]);
  const g = new AnimationGroup(name, s);
  g.addTargetedAnimation(a, target);
  return g;
}

describe("describeModel", () => {
  it("counts geometry, bones, materials and clips, ignoring empty meshes", () => {
    const s = scene();
    const box = MeshBuilder.CreateBox("box", { size: 1 }, s);
    box.material = new StandardMaterial("fur", s);
    const empty = MeshBuilder.CreateBox("__root__", {}, s);
    empty.setVerticesData("position", []);
    const { hip, skeleton } = rig(s);
    const walk = clip(s, "walk", hip, 120);
    const stats = describeModel({
      meshes: [box, empty],
      transformNodes: [hip],
      skeletons: [skeleton],
      animationGroups: [walk],
      materials: [box.material],
      textures: [],
    });
    expect(stats).toEqual({
      meshes: 1,
      triangles: 12,
      vertices: 24,
      bones: 3,
      nodes: 1,
      materials: 1,
      textures: 0,
      animations: [{ name: "walk", seconds: 2 }],
    });
  });

  it("counts unindexed meshes by their vertices", () => {
    const s = scene();
    const tri = MeshBuilder.CreateBox("tri", {}, s);
    tri.convertToUnIndexedMesh();
    expect(describeModel(parts({ meshes: [tri] })).triangles).toBe(12);
  });

  it("works on an AssetContainer", () => {
    const s = scene();
    const c = new AssetContainer(s);
    c.meshes.push(MeshBuilder.CreateSphere("ball", { segments: 4 }, s));
    expect(describeModel(c).meshes).toBe(1);
  });
});

describe("clipInfo", () => {
  it("reports seconds from the animation's frame rate, defaulting to 60 fps", () => {
    const s = scene();
    const node = new TransformNode("n", s);
    expect(clipInfo(clip(s, "a", node, 30))).toEqual({ name: "a", seconds: 0.5 });
    const empty = new AnimationGroup("empty", s);
    empty.normalize(0, 90);
    expect(clipInfo(empty).seconds).toBe(1.5);
  });
});

describe("measure", () => {
  it("bounds the meshes in world space", () => {
    const s = scene();
    const box = MeshBuilder.CreateBox("box", { width: 2, height: 4, depth: 2 }, s);
    box.position.y = 2;
    const b = measure(parts({ meshes: [box] }));
    expect(b.min.asArray()).toEqual([-1, 0, -1]);
    expect(b.max.asArray()).toEqual([1, 4, 1]);
    expect(b.center.asArray()).toEqual([0, 2, 0]);
    expect(b.radius).toBeCloseTo(Math.sqrt(24) / 2);
  });

  it("bounds the nodes when there's no mesh (an animation-only file), under a scaled __root__", () => {
    const s = scene();
    const { hip, knee, foot } = rig(s);
    const root = MeshBuilder.CreateBox("__root__", {}, s);
    root.setVerticesData("position", []);
    root.scaling.setAll(2);
    hip.parent = root;
    const b = measure(parts({ transformNodes: [hip, knee, foot] }));
    expect(b.min.y).toBe(0);
    expect(b.max.y).toBe(4);
    expect(b.radius).toBe(2);
  });

  it("falls back to a unit sphere at the origin for an empty file", () => {
    scene();
    expect(measure(parts({}))).toMatchObject({ radius: 1, center: Vector3.Zero() });
  });
});

describe("bone lines", () => {
  it("uses the skeleton's linked nodes, or every node when there's no skeleton", () => {
    const s = scene();
    const { hip, knee, foot, skeleton } = rig(s);
    const stray = new TransformNode("prop", s);
    expect(boneNodes(parts({ skeletons: [skeleton], transformNodes: [hip, knee, foot, stray] }))).toEqual([hip, knee, foot]);
    expect(boneNodes(parts({ transformNodes: [hip, stray] }))).toEqual([hip, stray]);
  });

  it("draws one segment per parented bone, follows the animation, and toggles", () => {
    const s = scene();
    const { hip, knee, foot } = rig(s);
    const root = new TransformNode("__root__", s);
    hip.parent = root;
    const observers = s.onAfterAnimationsObservable.observers.length;
    const lines = createBoneLines(s, [hip, knee, foot]);
    expect(lines.segments).toBe(2);
    expect(lines.visible).toBe(true);
    const mesh = s.getMeshByName("bones")!;
    const before = [...mesh.getVerticesData("position")!];
    hip.position.x = 3;
    s.onAfterAnimationsObservable.notifyObservers(s);
    const after = mesh.getVerticesData("position")!;
    expect(after[0]).toBe(before[0]! + 3);
    root.position.z = 1; // moving the root, which isn't a bone, moves the lines too
    s.onAfterAnimationsObservable.notifyObservers(s);
    expect(mesh.getVerticesData("position")![2]).toBe(1);
    lines.visible = false;
    expect(lines.visible).toBe(false);
    hip.position.x = 5;
    s.onAfterAnimationsObservable.notifyObservers(s);
    expect(mesh.getVerticesData("position")![0]).toBe(3);
    lines.dispose();
    expect(s.getMeshByName("bones")).toBeNull();
    expect(s.onAfterAnimationsObservable.observers.length).toBe(observers);
  });

  it("draws nothing for a lone node", () => {
    const s = scene();
    const lines = createBoneLines(s, [new TransformNode("solo", s)]);
    expect(lines.segments).toBe(0);
    expect(lines.visible).toBe(false);
    lines.visible = true;
    s.onAfterAnimationsObservable.notifyObservers(s);
    lines.dispose();
  });
});

describe("player", () => {
  it("plays one clip at a time, with speed and loop", () => {
    const s = scene();
    const node = new TransformNode("n", s);
    const walk = clip(s, "walk", node, 60);
    const sit = clip(s, "sit", node, 60);
    walk.start(true);
    sit.start(true); // the glTF loader starts every clip
    const player = createPlayer([walk, sit]);
    expect(player.names).toEqual(["walk", "sit"]);
    expect(player.current).toBeNull();
    expect(walk.isPlaying || sit.isPlaying).toBe(false);

    player.speed = 0.5;
    player.loop = false;
    player.play("walk");
    expect(player.current).toBe("walk");
    expect(walk.isPlaying).toBe(true);
    expect(walk.speedRatio).toBe(0.5);
    expect(walk.loopAnimation).toBe(false);

    player.play("sit");
    expect(walk.isPlaying).toBe(false);
    expect(sit.isPlaying).toBe(true);
    player.speed = 2;
    player.loop = true;
    expect(player.speed).toBe(2);
    expect(player.loop).toBe(true);
    expect(sit.speedRatio).toBe(2);
    expect(sit.loopAnimation).toBe(true);

    player.stop();
    expect(player.current).toBeNull();
    expect(sit.isPlaying).toBe(false);
    expect(() => player.play("fly")).toThrow(/fly/);
  });
});

describe("count", () => {
  it("groups thousands", () => {
    expect(count(15146)).toBe("15,146");
  });
});

function parts(p: Partial<Parameters<typeof describeModel>[0]>): Parameters<typeof describeModel>[0] {
  return { meshes: [], transformNodes: [], skeletons: [], animationGroups: [], materials: [], textures: [], ...p };
}
