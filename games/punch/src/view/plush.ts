import { type AssetContainer, Color3, Mesh, MeshBuilder, type PBRMaterial, type Scene, TransformNode } from "@babylonjs/core";
import type { AnchorPose, AnchorState } from "../sim/anchor";
import { PARTS, type PartName } from "../sim/ragdoll";
import { COLORS, type Looks } from "./looks";
import type { MonkeyModel } from "./monkeyModel";
import { follow, lerp } from "./pose";

type V3 = [number, number, number];

/**
 * Punch's arms for each way he holds his plush (shoulder rotations). His right hand carries it, dangling
 * by its paw; his left grooms (animated on top of `one-arm`). With it set down, his arms hang free.
 */
export const ARM_POSES: Record<AnchorPose | "free", { armL: V3; armR: V3 }> = {
  hand: { armL: [0, 0, -0.18], armR: [-0.35, 0, 0.3] },
  "one-arm": { armL: [-0.9, 0, -0.35], armR: [-0.7, 0, 0.45] },
  lap: { armL: [-0.75, 0, -0.45], armR: [-0.75, 0, 0.45] },
  free: { armL: [0, 0, -0.18], armR: [0, 0, 0.18] },
};

/** How far a pose change has eased after `ms`: about a third of a second to settle. */
export const poseEase = (ms: number) => 1 - Math.exp(-ms / 120);

/** Punch's arms follow how the sim says he holds the plush; `groom` swings his free (left) hand. */
export function createHolding() {
  const arms = { l: ARM_POSES.hand.armL[0], r: ARM_POSES.hand.armR[0] };
  return {
    reset() {
      Object.assign(arms, { l: ARM_POSES.hand.armL[0], r: ARM_POSES.hand.armR[0] });
    },
    update(model: MonkeyModel, anchor: AnchorState, ms: number, groom: number) {
      const target = ARM_POSES[anchor.held ? anchor.pose : "free"];
      const k = poseEase(ms);
      arms.l = lerp(arms.l, target.armL[0], k);
      arms.r = lerp(arms.r, target.armR[0], k);
      model.armL.rotation.x = arms.l + groom;
      model.armR.rotation.x = arms.r;
    },
  };
}

export interface Plush {
  readonly meshes: readonly Mesh[];
  /** Whether it was drawn from the GLB. */
  readonly fromModel: boolean;
  /** Per frame: left behind (`waiting`), it glows softly, so it's never lost (and the hint says so). */
  update(waiting: boolean, ms: number): void;
  dispose(): void;
}

/** The GLB's node for a part: `plush-torso`, `plush-head`… (the instance adds a suffix). */
const partNode = (roots: readonly TransformNode[], name: PartName) =>
  roots.flatMap((r) => r.getDescendants(false)).find((n) => n.name.startsWith(`plush-${name}`)) as TransformNode | undefined;

/**
 * Punch's anchor (iss-53bmysb): his orange plush orangutan, Oran-Mama, an original, unbranded design
 * (pri-dyp04t4), drawn over the sim's ragdoll (`ragdoll.ts`), one piece per part.
 * From `model` (the asset plush.glb: nodes named `plush-torso`, `plush-head`… each centred on its part,
 * modelled in Blender facing -Y) when it's there, or else from soft shapes.
 */
export function createPlush(scene: Scene, looks: Looks, parts: Readonly<Record<PartName, Mesh>>, model?: AssetContainer): Plush {
  const meshes: Mesh[] = [];
  const holders: TransformNode[] = [];
  const holder = (name: PartName) => {
    const node = new TransformNode(`plush-${name}-look`, scene);
    node.parent = parts[name];
    holders.push(node);
    parts[name].isVisible = false;
    return node;
  };
  let glowing: PBRMaterial[] = [];
  const made = model?.instantiateModelsToScene((n) => `${n}-${scene.getUniqueId()}`, false, { doNotInstantiate: true });
  const roots = (made?.rootNodes ?? []) as TransformNode[];
  const fromModel = !!made && PARTS.every((p) => partNode(roots, p.name));
  if (fromModel) {
    for (const part of PARTS) {
      const node = partNode(roots, part.name)!;
      const mirror = holder(part.name);
      mirror.scaling.x = -1; // glTF to Babylon, as the loader's root would: Blender's x is the game's -x
      node.parent = mirror;
      node.position.setAll(0);
      node.rotationQuaternion = null;
      node.rotation.setAll(0);
      node.scaling.setAll(1);
      if (node instanceof Mesh) meshes.push(node);
      for (const m of node.getChildMeshes(false)) meshes.push(m as Mesh);
    }
    for (const r of roots) r.dispose(); // the loader's empty root: the parts have their own now
    glowing = [...new Set(meshes.map((m) => m.material as PBRMaterial).filter((m) => m && "emissiveColor" in m))];
  } else {
    made?.dispose();
    const orange = looks.fur(COLORS.plush);
    const face = looks.flat("plush-face", COLORS.plushFace);
    const eye = looks.flat("eye", COLORS.eye);
    const add = (mesh: Mesh, name: PartName, material: typeof orange, at: V3 = [0, 0, 0], scale: V3 = [1, 1, 1]) => {
      mesh.material = material;
      mesh.parent = holder(name);
      mesh.position.set(...at);
      mesh.scaling.set(...scale);
      mesh.isPickable = false;
      meshes.push(mesh);
    };
    for (const part of PARTS) {
      const shape =
        part.shape === "sphere"
          ? MeshBuilder.CreateSphere(`plush-${part.name}-soft`, { diameter: part.radius * 2.15, segments: 12 }, scene)
          : MeshBuilder.CreateCapsule(`plush-${part.name}-soft`, { radius: part.radius * 1.1, height: part.length! + 0.01, tessellation: 10 }, scene);
      add(shape, part.name, orange, [0, 0, 0], part.name === "torso" ? [1, 1.15, 0.9] : [1, 1, 1]);
    }
    add(MeshBuilder.CreateSphere("plush-face", { diameter: 0.1, segments: 10 }, scene), "head", face, [0, -0.01, 0.05], [1, 0.85, 0.5]);
    add(MeshBuilder.CreateSphere("plush-belly", { diameter: 0.12, segments: 10 }, scene), "torso", face, [0, -0.01, 0.06], [1, 1.2, 0.4]);
    for (const side of [-1, 1]) add(MeshBuilder.CreateSphere(`plush-eye${side}`, { diameter: 0.016, segments: 6 }, scene), "head", eye, [side * 0.02, 0.005, 0.075]);
    glowing = "emissiveColor" in orange ? [orange as unknown as PBRMaterial] : [];
  }
  const base = glowing.map((m) => m.emissiveColor.clone());
  let glow = 0;
  let last = 0;
  return {
    meshes,
    fromModel,
    update(waiting, ms) {
      glow = lerp(glow, waiting ? 1 : 0, follow(Math.max(0, ms - last), 400));
      last = ms;
      const pulse = glow * (0.18 + 0.1 * Math.sin(ms / 400));
      glowing.forEach((m, i) => m.emissiveColor.copyFrom(base[i]!.add(new Color3(pulse, pulse * 0.7, pulse * 0.35))));
    },
    dispose() {
      glowing.forEach((m, i) => m.emissiveColor.copyFrom(base[i]!));
      for (const h of holders) h.dispose();
    },
  };
}
