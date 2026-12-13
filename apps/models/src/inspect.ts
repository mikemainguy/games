import type { AbstractMesh, AnimationGroup, BaseTexture, Material, Skeleton, TransformNode } from "@babylonjs/core";
import { Vector3 } from "@babylonjs/core";
import { worldPosition } from "./bones";

/** What a loaded model is made of. A Babylon `AssetContainer` has this shape. */
export interface ModelParts {
  meshes: AbstractMesh[];
  transformNodes: TransformNode[];
  skeletons: Skeleton[];
  animationGroups: AnimationGroup[];
  materials: Material[];
  textures: BaseTexture[];
}

export interface ClipInfo {
  name: string;
  seconds: number;
}

export interface ModelStats {
  /** Meshes that have geometry (the glTF loader's empty `__root__` doesn't count). */
  meshes: number;
  triangles: number;
  vertices: number;
  bones: number;
  /** Transform nodes: joints and empties. A skeleton-only file has these but no Babylon skeleton. */
  nodes: number;
  materials: number;
  textures: number;
  animations: ClipInfo[];
}

/** Babylon's glTF loader keys animations at 60 frames a second; use that when a group has no animations. */
const DEFAULT_FPS = 60;

export function clipInfo(group: AnimationGroup): ClipInfo {
  const fps = group.targetedAnimations[0]?.animation.framePerSecond ?? DEFAULT_FPS;
  return { name: group.name, seconds: (group.to - group.from) / fps };
}

export function describeModel(parts: ModelParts): ModelStats {
  const solid = parts.meshes.filter((m) => m.getTotalVertices() > 0);
  return {
    meshes: solid.length,
    triangles: solid.reduce((n, m) => n + Math.floor((m.getTotalIndices() || m.getTotalVertices()) / 3), 0),
    vertices: solid.reduce((n, m) => n + m.getTotalVertices(), 0),
    bones: parts.skeletons.reduce((n, s) => n + s.bones.length, 0),
    nodes: parts.transformNodes.length,
    materials: parts.materials.length,
    textures: parts.textures.length,
    animations: parts.animationGroups.map(clipInfo),
  };
}

export interface Bounds {
  min: Vector3;
  max: Vector3;
  center: Vector3;
  /** Half the diagonal: a camera at about 2.5× this distance sees the whole model. */
  radius: number;
}

/**
 * The model's extent in world space: from its meshes, or from its nodes when it has none
 * (a file holding only a skeleton and its animations, like Tripo's retarget clips).
 */
export function measure(parts: ModelParts): Bounds {
  const min = new Vector3(Infinity, Infinity, Infinity);
  const max = new Vector3(-Infinity, -Infinity, -Infinity);
  const solid = parts.meshes.filter((m) => m.getTotalVertices() > 0);
  if (solid.length > 0) {
    for (const mesh of solid) {
      mesh.computeWorldMatrix(true);
      const box = mesh.getBoundingInfo().boundingBox;
      min.minimizeInPlace(box.minimumWorld);
      max.maximizeInPlace(box.maximumWorld);
    }
  } else {
    for (const node of parts.transformNodes) {
      const p = worldPosition(node);
      min.minimizeInPlace(p);
      max.maximizeInPlace(p);
    }
  }
  if (!Number.isFinite(min.x)) return { min: Vector3.Zero(), max: Vector3.Zero(), center: Vector3.Zero(), radius: 1 };
  const center = min.add(max).scaleInPlace(0.5);
  return { min, max, center, radius: Math.max(Vector3.Distance(min, max) / 2, 0.01) };
}

/** e.g. "15,146" — counts in the stats panel. */
export function count(n: number): string {
  return n.toLocaleString("en-US");
}
