import { Color3, type LinesMesh, MeshBuilder, type Node, type Scene, type TransformNode, type Vector3 } from "@babylonjs/core";
import type { ModelParts } from "./inspect";

export interface BoneLines {
  /** One segment per bone, from its parent's joint to its own. */
  readonly segments: number;
  visible: boolean;
  dispose(): void;
}

/**
 * The nodes the skeletons drive. The glTF loader links each bone to a TransformNode, and the
 * animations move those nodes. With no skeleton, every transform node stands in.
 */
export function boneNodes(parts: ModelParts): TransformNode[] {
  const linked = parts.skeletons.flatMap((s) => s.bones.map((b) => b.getTransformNode())).filter((n) => n !== null);
  return linked.length > 0 ? linked : parts.transformNodes;
}

/**
 * Draws the skeleton as lines on top of the model, following its animation every frame.
 * It works on files with no mesh at all, so animation clips can be previewed on their own.
 */
export function createBoneLines(scene: Scene, nodes: TransformNode[], color = new Color3(1, 0.55, 0.15)): BoneLines {
  const set = new Set<object>(nodes);
  const pairs = nodes.flatMap((n) => (n.parent && set.has(n.parent) ? [[n.parent as TransformNode, n] as const] : []));
  const points = (): Vector3[][] => pairs.map(([a, b]) => [worldPosition(a), worldPosition(b)]);

  let lines: LinesMesh | null = null;
  if (pairs.length > 0) {
    lines = MeshBuilder.CreateLineSystem("bones", { lines: points(), updatable: true }, scene);
    lines.color = color;
    lines.renderingGroupId = 1; // on top of the mesh
    lines.isPickable = false;
  }
  const update = scene.onAfterAnimationsObservable.add(() => {
    if (lines?.isEnabled()) MeshBuilder.CreateLineSystem("bones", { lines: points(), instance: lines }, scene);
  });

  return {
    segments: pairs.length,
    get visible() {
      return lines?.isEnabled() ?? false;
    },
    set visible(on: boolean) {
      lines?.setEnabled(on);
    },
    dispose() {
      update.remove();
      lines?.dispose();
    },
  };
}

/**
 * A node's position from freshly computed matrices, top ancestor first. Cached matrices can be stale:
 * a file just loaded, or ancestors that aren't bones (the loader's __root__, an "Armature" empty).
 */
export function worldPosition(node: TransformNode): Vector3 {
  const chain: Node[] = [];
  for (let n: Node | null = node; n; n = n.parent) chain.unshift(n);
  for (const n of chain) n.computeWorldMatrix(true);
  return node.absolutePosition.clone();
}
