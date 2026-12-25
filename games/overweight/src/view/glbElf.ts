import { type AnimationGroup, type AssetContainer, Mesh, type Scene, TransformNode } from "@babylonjs/core";
import { fadeTowards, startFade, weightOf } from "@g/render";
import { ELF } from "../sim/elf";
import type { ElfLook } from "./elf";
import { ELF_CLIPS, type ElfClip, ONCE, clipRate, createClipChooser } from "./elfClips";
import { createParcel } from "./parcel";

/** The model's feet sit this far below the sim elf's centre: its ball's radius, the height it rests at (ELF_MODEL.md). */
export const FEET_BELOW = ELF.radius;
/** How long a clip takes to fade in. */
const BLEND_S = 0.12;

/** A clip's length in seconds, from its frames and its animations' frame rate. */
const lengthOf = (g: AnimationGroup) => (g.to - g.from) / (g.targetedAnimations[0]?.animation.framePerSecond ?? 60);

/**
 * The rigged elf from art/elf.blend (exported to elf.glb): its clips cross-fade by what the elf is doing, with at most
 * two weighted at once (@g/render's cross-fade). It faces +z, as the sim's elf does at heading 0, so it turns with it.
 */
export function glbElfLook(scene: Scene, file: AssetContainer): ElfLook {
  const root = new TransformNode("elf look", scene);
  const body = new TransformNode("elf body", scene);
  body.parent = root;
  body.position.y = -FEET_BELOW;
  const made = file.instantiateModelsToScene((n) => `elf ${n}`, true, { doNotInstantiate: true });
  for (const r of made.rootNodes) r.parent = body;
  for (const m of body.getChildMeshes(false)) if (m instanceof Mesh) m.isPickable = false;

  const groups = new Map<ElfClip, AnimationGroup>();
  for (const clip of ELF_CLIPS) {
    const g = made.animationGroups.find((a) => a.name === `elf ${clip}` || a.name === clip);
    if (g) groups.set(clip, g);
  }
  for (const g of made.animationGroups) g.stop();
  const lengths = Object.fromEntries([...groups].map(([clip, g]) => [clip, lengthOf(g)]));
  const chooser = createClipChooser(lengths);
  const fade = startFade<AnimationGroup | undefined>(groups.get("Idle"));
  for (const g of groups.values()) {
    g.start(true);
    g.weight = weightOf(fade, g);
  }
  /** A one-shot clip playing: when it started, so it can stop on its last frame instead of looping. */
  let once: { group: AnimationGroup; started: number } | undefined;
  let last: number | undefined;
  const parcel = createParcel(scene, root);

  return {
    root,
    place(at, facing, pose, seconds) {
      root.position.set(at.x, at.y, at.z);
      root.rotation.y = facing;
      const dt = last === undefined ? 0 : Math.max(0, seconds - last);
      last = seconds;
      const { clip, restart } = chooser.next(pose, seconds);
      const want = groups.get(clip) ?? groups.get(pose.holding ? "Carry" : "Idle");
      if (want && restart && ONCE.has(clip)) {
        want.goToFrame(want.from);
        want.play(true);
        once = { group: want, started: seconds };
      }
      if (once && seconds - once.started >= lengthOf(once.group) / once.group.speedRatio - 1 / 60) once.group.pause();
      fadeTowards(fade, want, dt > 0 ? Math.min(1, dt / BLEND_S) : 0);
      for (const g of groups.values()) g.weight = weightOf(fade, g);
      if (want) want.speedRatio = clipRate(clip, pose.speed);
    },
    show(state) {
      body.setEnabled(state === "elf");
      parcel.setEnabled(state === "wrapped");
    },
    dispose() {
      for (const g of made.animationGroups) g.dispose();
      for (const s of made.skeletons) s.dispose();
      root.dispose();
    },
  };
}
