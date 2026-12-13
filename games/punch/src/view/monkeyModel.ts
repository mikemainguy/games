import { type Material, type Mesh, MeshBuilder, type Scene, TransformNode } from "@babylonjs/core";
import type { MotionState } from "./clips";
import { COLORS, type Looks } from "./looks";
import { ARM_POSES, type Plush, createPlush } from "./plush";

export interface MonkeyModel {
  /** Placed on the monkey's body each frame; turns to face where it's going. */
  root: TransformNode;
  /** Bobs while walking. */
  rig: TransformNode;
  head: TransformNode;
  /** Shoulders: rotate them to move the arms. */
  armL: TransformNode;
  armR: TransformNode;
  /** The pose the arms rest in: grooming and jumping move them from here. */
  rest: { armL: [number, number, number]; armR: [number, number, number] };
  /** Punch: his arms hold the plush. */
  baby: boolean;
  /** Punch's plush, his anchor (src/view/plush.ts); undefined for the troop. */
  plush: Plush | undefined;
  meshes: Mesh[];
  /** Models with their own animation clips (glbMonkey.ts) play them by motion; the view then leaves the joints alone. */
  drive?: (state: MotionState, ms: number) => void;
  dispose(): void;
}

/** Makes one monkey's model: `createMonkeyModel` (primitives), or `glbMonkeys(file)` behind `?monkeys=glb`. */
export type MonkeyFactory = (scene: Scene, looks: Looks, options: ModelOptions) => MonkeyModel;

type V3 = [number, number, number];

export interface ModelOptions {
  name: string;
  /** The body's radius: the model is drawn in units of it, feet at -1. */
  radius: number;
  fur: string;
  /** Punch: a baby's proportions and lighter face, hugging his plush orangutan. */
  baby?: boolean;
}

/**
 * A Japanese macaque from primitives, facing +z: a round body, a big furry head with a pink
 * face, short arms and a stubby tail. Punch is a baby holding his orange plush to his chest.
 */
export function createMonkeyModel(scene: Scene, looks: Looks, { name, radius: u, fur, baby = false }: ModelOptions): MonkeyModel {
  const meshes: Mesh[] = [];
  const furMat = looks.fur(fur);
  const faceMat = looks.flat("face", baby ? COLORS.babyFace : COLORS.face);
  const eyeMat = looks.flat("eye", COLORS.eye);
  const root = new TransformNode(`${name}-model`, scene);
  const rig = new TransformNode(`${name}-rig`, scene);
  rig.parent = root;

  const place = (mesh: Mesh, material: Material, parent: TransformNode, at: V3, scale: V3 = [1, 1, 1], rot: V3 = [0, 0, 0]) => {
    mesh.material = material;
    mesh.parent = parent;
    mesh.position.set(at[0] * u, at[1] * u, at[2] * u);
    mesh.scaling.set(...scale);
    mesh.rotation.set(...rot);
    mesh.isPickable = false;
    meshes.push(mesh);
    return mesh;
  };
  const ball = (part: string, d: number, material: Material, parent: TransformNode, at: V3, scale?: V3) =>
    place(MeshBuilder.CreateSphere(`${name}-${part}`, { diameter: d * u, segments: 12 }, scene), material, parent, at, scale);
  const limb = (part: string, r: number, h: number, material: Material, parent: TransformNode, at: V3, rot?: V3) =>
    place(MeshBuilder.CreateCapsule(`${name}-${part}`, { radius: r * u, height: h * u, tessellation: 10 }, scene), material, parent, at, [1, 1, 1], rot);
  const node = (part: string, parent: TransformNode, at: V3) => {
    const n = new TransformNode(`${name}-${part}`, scene);
    n.parent = parent;
    n.position.set(at[0] * u, at[1] * u, at[2] * u);
    return n;
  };

  const headSize = baby ? 1.4 : 1.15;
  const headY = baby ? 0.72 : 0.75;
  ball("body", 1, furMat, rig, [0, -0.28, 0], baby ? [1.3, 1.3, 1.2] : [1.45, 1.5, 1.3]);
  for (const side of [-1, 1]) ball(`foot${side}`, 0.42, furMat, rig, [side * 0.36, -0.82, 0.28]);
  limb("tail", 0.11, 0.5, furMat, rig, [0, -0.62, -0.58], [-0.9, 0, 0]);

  const head = node("head", rig, [0, headY, 0.04]);
  ball("skull", headSize, furMat, head, [0, 0, 0]);
  const f = headSize / 1.15;
  // A macaque's face is flat and bare, framed by fur, with close-set eyes under a furry brow.
  ball("face", 0.78 * f, faceMat, head, [0, -0.06 * f, 0.44 * f], [0.92, 1, 0.42]);
  ball("brow", 0.7 * f, furMat, head, [0, 0.24 * f, 0.36 * f], [1, 0.42, 0.5]);
  ball("nose", 0.12 * f, faceMat, head, [0, -0.08 * f, 0.62 * f], [1.3, 0.8, 0.8]);
  for (const side of [-1, 1]) {
    ball(`eye${side}`, 0.14 * f, eyeMat, head, [side * 0.13 * f, 0.07 * f, 0.58 * f]);
    ball(`ear${side}`, 0.28 * f, faceMat, head, [side * 0.55 * f, 0.08 * f, 0]);
  }

  const armL = node("armL", rig, [-0.6, 0.18, 0.05]);
  const armR = node("armR", rig, [0.6, 0.18, 0.05]);
  limb("armL-limb", 0.17, 0.85, furMat, armL, [0, -0.36, 0]);
  limb("armR-limb", 0.17, 0.85, furMat, armR, [0, -0.36, 0]);
  const rest: MonkeyModel["rest"] = baby ? ARM_POSES.hug : { armL: [0, 0, -0.18], armR: [0, 0, 0.18] }; // babies hug the plush
  armL.rotation.set(...rest.armL);
  armR.rotation.set(...rest.armR);

  const plush = baby ? createPlush(scene, looks, rig, u) : undefined;
  if (plush) meshes.push(...plush.meshes);

  return {
    root,
    rig,
    head,
    armL,
    armR,
    rest,
    baby,
    plush,
    meshes,
    dispose() {
      root.dispose();
    },
  };
}
