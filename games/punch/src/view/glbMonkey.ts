import { type AnimationGroup, type AssetContainer, Color3, Mesh, PBRMaterial, StandardMaterial, TransformNode, Vector3 } from "@babylonjs/core";
import { type Motion, STAND_IN_CLIPS, clipRate, motionFor, turnBend } from "./clips";
import { type FurOptions, addFurShells } from "./furShells";
import type { MonkeyFactory, MonkeyModel } from "./monkeyModel";
import { follow, lerp } from "./pose";
import { BEND_CHAIN, bendInto } from "./turnBend";

/**
 * A GLB monkey is this many body radii tall, standing in its file's rest pose: a little under its sphere's
 * height, so its body (longer than it is tall, on all fours) doesn't reach far past the sphere's ends.
 */
export const BODY_HEIGHT = 1.9;
/** Punch's own model stands taller for his sphere: a baby's big head, and room to carry his plush. */
export const BABY_HEIGHT = 2.6;
/** The rig's right hand: its palm, where the plush's paw is held. */
export const HAND_BONE = "Bip01_R_Finger0";
/** Clips cross-fade over about this long. */
const BLEND_MS = 150;
/** How much of the fur colour tints the model's own texture: a little, so the troop isn't identical. */
const TINT = 0.6;

export interface GlbOptions {
  clips?: Record<Motion, string>;
  /** Turns the model to face +z, like the primitive one, if its file faces elsewhere. */
  facing?: number;
  /** Punch's own model, a baby with the same rig and clips; without it he's a copy of the troop's. */
  baby?: AssetContainer;
  /** Soft shell fur on Punch (`furShells.ts`), over his model's own fur cards. */
  babyFur?: FurOptions;
}

/** How tall a file's model stands, and where its floor is, so each copy can be fitted to its sphere. */
function fit(source: AssetContainer) {
  const min = new Vector3(Infinity, Infinity, Infinity);
  const max = new Vector3(-Infinity, -Infinity, -Infinity);
  for (const m of source.meshes) {
    if (m.getTotalVertices() === 0) continue;
    m.computeWorldMatrix(true);
    const box = m.getBoundingInfo().boundingBox;
    min.minimizeInPlace(box.minimumWorld);
    max.maximizeInPlace(box.maximumWorld);
  }
  return {
    source,
    height: Number.isFinite(min.y) && max.y > min.y ? max.y - min.y : 1,
    // A character file stands on its origin, and its clips put the feet there; its rest pose can stand
    // higher (straight legs where the clips crouch), so the floor is the origin unless the model reaches below it.
    floor: Number.isFinite(min.y) ? Math.min(min.y, 0) : 0,
    names: source.animationGroups.map((g) => g.name),
  };
}

/**
 * Monkeys made from a rigged, animated GLB (when the stand-in file is here, iss-6pxe6hg), one copy each, in place
 * of the primitive macaque. The file's clips play by motion (`clips.ts`), cross-fading. They're drawn over
 * the same sim spheres, so the sim never knows (pri-w7jevfq).
 */
export function glbMonkeys(source: AssetContainer, { clips = STAND_IN_CLIPS, facing = 0, baby: babySource, babyFur }: GlbOptions = {}): MonkeyFactory {
  const adult = fit(source);
  const young = babySource ? fit(babySource) : adult;

  return (scene, looks, { name, radius: u, fur, baby = false }): MonkeyModel => {
    const { source, height, floor, names } = baby ? young : adult;
    const node = (part: string, parent: TransformNode) => {
      const n = new TransformNode(`${name}-${part}`, scene);
      n.parent = parent;
      return n;
    };
    const root = new TransformNode(`${name}-model`, scene);
    const rig = node("rig", root);
    const body = node("glb", rig);
    const s = ((baby && babySource ? BABY_HEIGHT : BODY_HEIGHT) * u) / height;
    body.scaling.setAll(s);
    body.position.y = -u - floor * s; // feet on the ground, like the primitive model's
    body.rotation.y = facing;

    const made = source.instantiateModelsToScene((n) => `${name}-${n}`, true, { doNotInstantiate: true });
    for (const r of made.rootNodes) r.parent = body;
    const meshes = made.rootNodes.flatMap((r) => [r, ...r.getChildMeshes(false)]).filter((m): m is Mesh => m instanceof Mesh);
    const c = Color3.FromHexString(fur);
    const top = Math.max(c.r, c.g, c.b, 0.01);
    const tint = new Color3(lerp(1, c.r / top, TINT), lerp(1, c.g / top, TINT), lerp(1, c.b / top, TINT));
    const materials = new Set(meshes.flatMap((m) => (m.material ? [m.material] : [])));
    for (const m of materials) {
      if (m instanceof PBRMaterial) m.albedoColor = tint;
      else if (m instanceof StandardMaterial) m.diffuseColor = tint;
    }
    for (const m of meshes) m.isPickable = false;
    if (baby && babyFur) {
      for (const m of meshes.filter((x) => x.skeleton)) {
        const fur = addFurShells(m, babyFur);
        meshes.push(...fur.meshes);
        for (const x of fur.materials) materials.add(x);
      }
    }

    const groups = new Map<Motion, AnimationGroup>();
    for (const [motion, clip] of Object.entries(clips) as [Motion, string][]) {
      const g = made.animationGroups[names.indexOf(clip)];
      if (g) groups.set(motion, g);
    }
    for (const g of made.animationGroups) g.stop();
    const weights = new Map<AnimationGroup, number>();
    for (const g of new Set(groups.values())) {
      g.start(true);
      g.weight = g === groups.get("idle") ? 1 : 0;
      weights.set(g, g.weight);
    }

    // Turning, it bends into the turn on top of its clips (turnBend.ts): spine, neck and head lead, the tail swings out.
    const bones = made.rootNodes.flatMap((r) => r.getDescendants(false)) as TransformNode[];
    const chain = BEND_CHAIN.flatMap(([bone, share]) => {
      const found = bones.find((b) => b.name === `${name}-${bone}`);
      return found ? [[found, share] as [TransformNode, number]] : [];
    });
    const ancestors: TransformNode[] = [];
    for (let n = chain[0]?.[0].parent as TransformNode | null; n; n = n.parent as TransformNode | null) ancestors.unshift(n);
    let bend = 0;
    const bending = scene.onAfterAnimationsObservable.add(() => bendInto(chain, bend, ancestors));

    return {
      root,
      rig,
      // The clips move the head and arms; these only satisfy the interface (the primitive model's joints).
      head: node("head", rig),
      armL: node("armL", rig),
      armR: node("armR", rig),
      rest: { armL: [0, 0, 0], armR: [0, 0, 0] },
      baby,
      meshes,
      hand: bones.find((b) => b.name === `${name}-${HAND_BONE}`),
      drive(state, ms) {
        const motion = motionFor(state);
        bend = lerp(bend, turnBend(state.turn ?? 0, state.speed), follow(ms, 180));
        const want = groups.get(motion) ?? groups.get("idle");
        const k = follow(ms, BLEND_MS);
        for (const [g, w] of weights) {
          const next = lerp(w, g === want ? 1 : 0, k);
          weights.set(g, next);
          g.weight = next;
        }
        if (want) want.speedRatio = clipRate(motion, state.speed, state.turn);
      },
      dispose() {
        bending.remove();
        for (const g of made.animationGroups) g.dispose();
        for (const sk of made.skeletons) sk.dispose();
        root.dispose(); // the textures are shared by every copy, so only the cloned materials go
        for (const m of materials) m.dispose(false, false);
      },
    };
  };
}

