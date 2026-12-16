import { type AnimationGroup, type AssetContainer, Material, Mesh, MeshBuilder, type Scene, TransformNode, Vector3 } from "@babylonjs/core";
import { fadeTowards, startFade, weightOf } from "./crossFade";
import type { Looks } from "./looks";
import { follow } from "./pose";

/** What an animal is doing, for its clips. */
/** `carry`: standing with something in its beak (Mabel looks about instead of pecking). */
export type Motion = "idle" | "carry" | "walk" | "run" | "air" | "flap" | "hit";

/** An animal's model: placed and turned by its root; `drive` picks and blends its clips. */
export interface AnimalModel {
  readonly root: TransformNode;
  readonly meshes: Mesh[];
  /** A bone (or a primitive model's joint) by its name in the file, if there is one. */
  bone(name: string): TransformNode | undefined;
  /** Per frame: cross-fade to this motion's clip, played at `rate`. */
  drive(motion: Motion, ms: number, rate?: number): void;
  /** Starts this motion's clip again from its first frame (a new wingbeat). */
  replay(motion: Motion): void;
  dispose(): void;
}

/** Which of a file's clips plays for each motion; a missing one falls back to idle. */
export type Clips = Partial<Record<Motion, string>>;

const BLEND_MS = 140;
/** A cut-out's edge: texture alpha below this doesn't draw (as glTF's MASK default). */
export const CUTOFF = 0.5;

/**
 * Cut-outs, not see-through: the chicken files (hen.glb, rooster.glb) mark their one body material BLEND, for the
 * holes in their textures. A blended mesh doesn't write depth, so drawn two-sided its far side shows through its near
 * side. Their alpha is cut-out (mostly fully solid or fully clear), so alpha-test it instead, as the trees' leaves
 * are: solid where it's solid, writing depth, nothing to sort.
 */
export function cutOut(meshes: readonly Mesh[]): void {
  for (const m of meshes) {
    const mat = m.material;
    if (!mat || mat.transparencyMode !== Material.MATERIAL_ALPHABLEND) continue;
    mat.transparencyMode = Material.MATERIAL_ALPHATEST;
    (mat as Material & { alphaCutOff?: number }).alphaCutOff = CUTOFF;
  }
}

/**
 * One copy of an animal from its GLB, `height` metres tall, standing on its origin, facing +z (turned by `facing`).
 * `cutout`: its blended materials are cut-outs (see `cutOut`).
 */
export function glbAnimal(
  scene: Scene,
  file: AssetContainer,
  name: string,
  { height, clips, facing = 0, cutout = false }: { height: number; clips: Clips; facing?: number; cutout?: boolean },
): AnimalModel {
  const root = new TransformNode(name, scene);
  const body = new TransformNode(`${name}-body`, scene);
  body.parent = root;
  const made = file.instantiateModelsToScene((n) => `${name}-${n}`, true, { doNotInstantiate: true });
  for (const r of made.rootNodes) r.parent = body;
  const meshes = made.rootNodes.flatMap((r) => [r, ...r.getChildMeshes(false)]).filter((m): m is Mesh => m instanceof Mesh);
  // Fit: the file's rest pose, measured once, scaled to the height wanted, feet on the ground.
  const min = new Vector3(Infinity, Infinity, Infinity);
  const max = new Vector3(-Infinity, -Infinity, -Infinity);
  // Skinned meshes are drawn by their bones, so it's the posed skeleton that's measured, not the mesh's own transform.
  const nodes = [root, ...root.getDescendants(false)];
  for (let pass = 0; pass < 2; pass++) for (const n of nodes) n.computeWorldMatrix(true);
  for (const sk of made.skeletons) sk.prepare(true);
  for (const m of meshes) {
    if (m.getTotalVertices() === 0) continue;
    m.refreshBoundingInfo({ applySkeleton: true });
    min.minimizeInPlace(m.getBoundingInfo().boundingBox.minimumWorld);
    max.maximizeInPlace(m.getBoundingInfo().boundingBox.maximumWorld);
  }
  const tall = Number.isFinite(min.y) && max.y > min.y ? max.y - min.y : 1;
  body.scaling.setAll(height / tall);
  body.position.y = -Math.min(0, Number.isFinite(min.y) ? min.y : 0) * (height / tall);
  body.rotation.y = facing;
  for (const m of meshes) m.isPickable = false;
  if (cutout) cutOut(meshes);

  const groups = new Map<Motion, AnimationGroup>();
  for (const [motion, clip] of Object.entries(clips) as [Motion, string][]) {
    const g = made.animationGroups.find((a) => a.name === `${name}-${clip}` || a.name === clip);
    if (g) groups.set(motion, g);
  }
  for (const g of made.animationGroups) g.stop();
  const clipsUsed = [...new Set(groups.values())];
  const fade = startFade<AnimationGroup | undefined>(groups.get("idle"));
  for (const g of clipsUsed) {
    g.start(true);
    g.weight = weightOf(fade, g);
  }
  const bones = made.rootNodes.flatMap((r) => r.getDescendants(false)) as TransformNode[];

  return {
    root,
    meshes,
    bone: (bone) => bones.find((b) => b.name === `${name}-${bone}`),
    drive(motion, ms, rate = 1) {
      const want = groups.get(motion) ?? groups.get("idle");
      fadeTowards(fade, want, follow(ms, BLEND_MS));
      for (const g of clipsUsed) g.weight = weightOf(fade, g);
      if (want) want.speedRatio = rate;
    },
    replay(motion) {
      const g = groups.get(motion);
      g?.goToFrame(g.from);
    },
    dispose() {
      for (const g of made.animationGroups) g.dispose();
      for (const s of made.skeletons) s.dispose();
      root.dispose();
    },
  };
}

/** A bird from primitives, for when its file isn't here: a round body, a head, a beak, a comb and two legs. */
export function primitiveBird(scene: Scene, looks: Looks, name: string, { height, feathers, comb = "#c8322a" }: { height: number; feathers: string; comb?: string }): AnimalModel {
  const root = new TransformNode(name, scene);
  const u = height / 0.5;
  const part = (mesh: Mesh, hex: string, x: number, y: number, z: number) => {
    mesh.parent = root;
    mesh.position.set(x * u, y * u, z * u);
    mesh.material = looks.paint(`${name} ${hex}`, hex);
    mesh.isPickable = false;
    return mesh;
  };
  const body = part(MeshBuilder.CreateSphere(`${name}-body`, { diameterX: 0.3 * u, diameterY: 0.26 * u, diameterZ: 0.38 * u, segments: 10 }, scene), feathers, 0, 0.24, 0);
  const head = part(MeshBuilder.CreateSphere(`${name}-head`, { diameter: 0.14 * u, segments: 8 }, scene), feathers, 0, 0.42, 0.14);
  const beak = part(MeshBuilder.CreateCylinder(`${name}-beak`, { diameterTop: 0, diameterBottom: 0.04 * u, height: 0.07 * u, tessellation: 6 }, scene), "#e0a030", 0, 0.41, 0.23);
  beak.rotation.x = Math.PI / 2;
  const crest = part(MeshBuilder.CreateBox(`${name}-comb`, { width: 0.02 * u, height: 0.06 * u, depth: 0.08 * u }, scene), comb, 0, 0.5, 0.14);
  const legs = [-0.05, 0.05].map((x) => part(MeshBuilder.CreateCylinder(`${name}-leg`, { diameter: 0.025 * u, height: 0.14 * u, tessellation: 5 }, scene), "#d8962c", x, 0.07, 0));
  const meshes = [body, head, beak, crest, ...legs];
  let phase = 0;
  return {
    root,
    meshes,
    bone: (bone) => (bone === "head" ? head : bone === "Beak" ? beak : undefined),
    drive(motion, ms, rate = 1) {
      phase += (ms / 1000) * rate * (motion === "walk" ? 9 : motion === "run" || motion === "air" || motion === "flap" ? 14 : 2);
      const stride = motion === "walk" || motion === "run" ? 0.5 : 0;
      legs.forEach((l, i) => (l.rotation.x = Math.sin(phase + i * Math.PI) * stride));
      body.rotation.z = motion === "hit" ? Math.sin(phase * 3) * 0.3 : 0;
      head.position.z = (0.14 + (motion === "walk" ? Math.sin(phase * 2) * 0.02 : 0)) * u;
    },
    replay: () => undefined, // no clips to restart
    dispose: () => root.dispose(),
  };
}
