import { type AssetContainer, type Scene, TransformNode } from "@babylonjs/core";
import { HEN_RADIUS } from "../sim/hen";
import { yawOf } from "../sim/rules";
import type { World } from "../sim/world";
import { type AnimalModel, type Clips, glbAnimal, primitiveBird } from "./animalModel";
import { holdFrom, inFrameOf } from "./beakHold";
import type { Looks } from "./looks";
import { FLAP_MS, clipRate, henMotion } from "./motion";
import { easeAngle, follow } from "./pose";
import { createRagdollPose } from "./ragdollPose";

/** Mabel stands this tall (m). */
export const HEN_HEIGHT = 0.55;
/** The hen file's clips: hers (media/chicken/Chicken/SK_Chicken.blend), plus Flap and Glide, which scripts/hen.py adds. */
export const HEN_CLIPS: Clips = { idle: "Idle", carry: "IdleCarry", walk: "Walk", run: "Run", air: "Glide", flap: "Flap", hit: "GetHit" };
/** Her file's head bone and the empty between her beak's tips (scripts/hen.py); a primitive bird has "head" and "Beak". */
export const HEAD_BONE = "CHICKEN_-Head";
export const BEAK_BONE = "Beak";

export interface HenView {
  readonly model: AnimalModel;
  /** Where what she carries is held: in her beak, turning and tilting with her head; +z ahead, +y up. */
  readonly beak: TransformNode;
  /** A flap just now: her wings beat. */
  flapped(): void;
  /** Per frame: follow her body, face the way she's going (or `heading`, the keys'), and play her clips. */
  update(world: World, ms: number, heading?: number): void;
  dispose(): void;
}

export function createHenView(scene: Scene, looks: Looks, file?: AssetContainer): HenView {
  const model = file ? glbAnimal(scene, file, "mabel", { height: HEN_HEIGHT, clips: HEN_CLIPS }) : primitiveBird(scene, looks, "mabel", { height: HEN_HEIGHT, feathers: "#a8582a" });
  const beak = new TransformNode("mabel-beak", scene);
  beak.parent = model.root;
  const beakBone = model.bone(BEAK_BONE);
  const headBone = model.bone(HEAD_BONE) ?? model.bone("head");
  /** Without a beak to follow, it's where her beak would be. */
  beak.position.set(0, HEN_HEIGHT * 0.78, HEN_HEIGHT * 0.45);
  const ragdoll = createRagdollPose(scene, model); // tumbling (physics movement): her bones follow her flopping parts
  let yaw = 0;
  let lastYaw = 0;
  let sinceFlap = Infinity;

  return {
    model,
    beak,
    flapped() {
      sinceFlap = 0;
      model.replay("flap"); // each flap starts its beat from wings-up
    },
    update(world, ms, heading) {
      sinceFlap += ms;
      if (beakBone) {
        // From last frame's pose, before her root moves this frame.
        const hold = holdFrom(inFrameOf(model.root, beakBone), headBone && inFrameOf(model.root, headBone));
        if (Number.isFinite(hold.at.x)) beak.position.copyFrom(hold.at);
        beak.rotation.set(hold.pitch, hold.yaw, 0);
      }
      const { hen } = world;
      const p = hen.mesh.position;
      model.root.position.set(p.x, p.y - HEN_RADIUS, p.z);
      const speed = Math.hypot(hen.velocity.x, hen.velocity.z);
      const want = heading ?? (speed > 0.3 ? yawOf(hen.velocity) : yaw);
      yaw = easeAngle(yaw, want, follow(ms, 70));
      const turn = ms > 0 ? (yaw - lastYaw) / (ms / 1000) : 0;
      lastYaw = yaw;
      model.root.rotation.y = yaw;
      const motion = henMotion({ speed, grounded: hen.grounded, dazed: world.dazed > 0, turn, flapping: sinceFlap < FLAP_MS, carrying: world.errands.carrying || world.feathers.held !== undefined });
      model.drive(motion, ms, clipRate(motion, speed));
      ragdoll.follow(hen.tumble, hen.mesh, ms);
    },
    dispose() {
      ragdoll.dispose();
      model.dispose();
      beak.dispose();
    },
  };
}
