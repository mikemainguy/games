import { type Material, type Mesh, MeshBuilder, type Scene, TransformNode } from "@babylonjs/core";
import type { AnchorPose } from "../sim/anchor";
import { COLORS, type Looks } from "./looks";

type V3 = [number, number, number];

/** Where the plush sits for each way Punch holds it, relative to his chest: offset (in body radii) and tilt. */
export const PLUSH_POSES: Record<AnchorPose, { at: V3; tilt: V3 }> = {
  hug: { at: [0, 0, 0], tilt: [0, 0, 0] },
  "one-arm": { at: [-0.32, -0.12, -0.08], tilt: [0, 0.55, 0.25] },
  lap: { at: [0, -0.42, 0.12], tilt: [0.35, 0, 0] },
};

/** Punch's arms for each pose (shoulder rotations): his grooming hand is animated on top of `one-arm`. */
export const ARM_POSES: Record<AnchorPose, { armL: V3; armR: V3 }> = {
  hug: { armL: [-1.25, 0, -0.55], armR: [-1.25, 0, 0.55] },
  "one-arm": { armL: [-1.25, 0, -0.55], armR: [-1.25, 0, 0.55] },
  lap: { armL: [-0.75, 0, -0.45], armR: [-0.75, 0, 0.45] },
};

/** How far a pose change has eased after `ms`: about a third of a second to settle. */
export const poseEase = (ms: number) => 1 - Math.exp(-ms / 120);

export interface Plush {
  readonly root: TransformNode;
  readonly meshes: readonly Mesh[];
  /** The pose it's easing towards. */
  readonly pose: AnchorPose;
  /** Eases towards how the sim says Punch holds it. */
  update(pose: AnchorPose, ms: number): void;
}

/**
 * Punch's anchor (iss-53bmysb): his orange plush orangutan, an original, unbranded design
 * (pri-dyp04t4). This module owns its look and how it's held; every chapter uses it.
 * It's drawn in units of Punch's body radius `u`, parented to his rig at his chest.
 */
export function createPlush(scene: Scene, looks: Looks, rig: TransformNode, u: number): Plush {
  const root = new TransformNode("plush", scene);
  root.parent = rig;
  const meshes: Mesh[] = [];
  const place = (mesh: Mesh, material: Material, at: V3, scale: V3 = [1, 1, 1], rot: V3 = [0, 0, 0]) => {
    mesh.material = material;
    mesh.parent = root;
    mesh.position.set(at[0] * u, at[1] * u, at[2] * u);
    mesh.scaling.set(...scale);
    mesh.rotation.set(...rot);
    mesh.isPickable = false;
    meshes.push(mesh);
  };
  const ball = (part: string, d: number, m: Material, at: V3, scale?: V3) =>
    place(MeshBuilder.CreateSphere(`plush-${part}`, { diameter: d * u, segments: 12 }, scene), m, at, scale);
  const orange = looks.fur(COLORS.plush);
  const face = looks.flat("plush-face", COLORS.plushFace);
  const eye = looks.flat("eye", COLORS.eye);
  ball("body", 0.95, orange, [0.12, -0.18, 0.7]);
  ball("head", 0.72, orange, [0.3, 0.42, 0.78]);
  ball("face", 0.5, face, [0.34, 0.38, 1.02], [1, 0.9, 0.45]);
  for (const side of [-1, 1]) {
    ball(`eye${side}`, 0.08, eye, [0.34 + side * 0.1, 0.46, 1.13]);
    // Its long arms reach round Punch's shoulders and hang down his back, so it shows from behind too.
    const arm = MeshBuilder.CreateCapsule(`plush-arm${side}`, { radius: 0.11 * u, height: 1.5 * u, tessellation: 10 }, scene);
    place(arm, orange, [side * 0.55, 0.3, -0.05], [1, 1, 1], [-0.25, 0, side * 0.35]);
    ball(`leg${side}`, 0.36, orange, [0.12 + side * 0.24, -0.62, 0.8]);
  }

  let pose: AnchorPose = "hug";
  return {
    root,
    meshes,
    get pose() {
      return pose;
    },
    update(next, ms) {
      pose = next;
      const { at, tilt } = PLUSH_POSES[next];
      const k = poseEase(ms);
      root.position.set(
        root.position.x + (at[0] * u - root.position.x) * k,
        root.position.y + (at[1] * u - root.position.y) * k,
        root.position.z + (at[2] * u - root.position.z) * k,
      );
      root.rotation.set(
        root.rotation.x + (tilt[0] - root.rotation.x) * k,
        root.rotation.y + (tilt[1] - root.rotation.y) * k,
        root.rotation.z + (tilt[2] - root.rotation.z) * k,
      );
    },
  };
}
