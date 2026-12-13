import { createRng } from "@g/core";
import type { Scene } from "@babylonjs/core";
import type { AnchorPose } from "./anchor";
import type { Monkey } from "./monkey";
import { type Ragdoll, createRagdoll } from "./ragdoll";
import { type Vec3, horizontalDistance } from "./rules";

/** From this chapter on (IV, Growing Up), he sets the plush down to groom (dec-92xxdvn). */
export const LEAVING_CHAPTER = 3;
/** How often, having set it down, he walks on without it. */
export const LEAVE_CHANCE = 0.5;
/** Once he's this far from it (m), he's left it behind: coming back within `PICKUP` picks it up. */
export const STRAY = 2.5;
export const PICKUP = 0.75;

/** Where his hand holds it for each pose, relative to his centre: right, up, forward (m). */
export const HAND: Record<AnchorPose, Vec3> = {
  hand: { x: 0.3, y: -0.06, z: 0.2 }, // beside his front leg, clear of his body, so it swings free
  "one-arm": { x: 0.26, y: -0.1, z: 0.24 },
  lap: { x: 0.04, y: -0.2, z: 0.36 },
};

/** How fast his hand takes over from `HAND.hand` once the view says where it is, and gives it back (per second). */
const GRIP_EASE = 5;

/** How fast his facing turns to follow where he walks (radians a second). */
const FACING_TURN = 8;
const STEP_S = 1 / 60;

export interface OranMama {
  readonly doll: Ragdoll;
  readonly held: boolean;
  /** He walked on without it and hasn't been back yet. */
  readonly waiting: boolean;
  /** Before the physics step: his hand, at his side the way he faces, holds it. */
  beforeStep(pose: AnchorPose): void;
  /**
   * Where his model's right hand is this frame, from his centre (world axes, m), or undefined: then
   * `HAND` places it. The view's walk and turn clips move his hand, and carrying it, the plush follows
   * (dec-9ymz8h7). Only the dangling pose follows it; sitting holds keep `HAND`.
   */
  grip(offset: Vec3 | undefined): void;
  /** After it: sets it down to groom, picks it up again, or leaves it for now. `dusk`: it must be in his lap. */
  afterStep(chapter: number, grooming: boolean, dusk: boolean): void;
  dispose(): void;
}

/** Punch's plush, Oran-Mama, in the sim: a ragdoll in his hand, set down and picked up by the rules above. */
export function createOranMama(scene: Scene, punch: Monkey, seed: number, onFirstLeft: () => void = () => {}): OranMama {
  const rng = createRng(seed ^ 0x0a4a);
  let facing = Math.atan2(-punch.mesh.position.x, -punch.mesh.position.z); // facing in, like the day's camera
  let pose: AnchorPose = "hand";
  let grip: Vec3 | undefined;
  let gripping = 0; // how much his model's hand, rather than HAND, places it
  const handAt = (): Vec3 => {
    const p = punch.mesh.position;
    const o = HAND[pose];
    const [s, c] = [Math.sin(facing), Math.cos(facing)];
    const at = { x: p.x + o.x * c + o.z * s, y: p.y + o.y, z: p.z - o.x * s + o.z * c };
    if (!grip || gripping <= 0) return at;
    const k = gripping;
    return { x: at.x + (p.x + grip.x - at.x) * k, y: at.y + (p.y + grip.y - at.y) * k, z: at.z + (p.z + grip.z - at.z) * k };
  };
  const doll = createRagdoll(scene, handAt());
  let forgetting = false;
  let strayed = false;
  let everLeft = false;
  return {
    doll,
    get held() {
      return doll.held;
    },
    get waiting() {
      return !doll.held && forgetting && strayed;
    },
    beforeStep(next) {
      pose = next;
      const v = punch.velocity;
      if (Math.hypot(v.x, v.z) > 0.3) {
        const off = Math.atan2(Math.sin(Math.atan2(v.x, v.z) - facing), Math.cos(Math.atan2(v.x, v.z) - facing));
        facing += Math.max(-FACING_TURN * STEP_S, Math.min(FACING_TURN * STEP_S, off));
      }
      const want = pose === "hand" && grip ? 1 : 0;
      gripping += Math.max(-GRIP_EASE * STEP_S, Math.min(GRIP_EASE * STEP_S, want - gripping));
      doll.hold(handAt());
    },
    grip(offset) {
      grip = offset;
    },
    afterStep(chapter, grooming, dusk) {
      const away = horizontalDistance(punch.mesh.position, doll.at);
      if (dusk) {
        if (doll.held) return;
        if (away < 1) doll.grab(handAt());
        else doll.fetch(handAt()); // it must be in his lap by dusk: it's never lost
        return;
      }
      if (doll.held) {
        if (chapter < LEAVING_CHAPTER || !grooming) return;
        doll.drop(); // both hands free to groom
        forgetting = rng.next() < LEAVE_CHANCE;
        strayed = false;
        return;
      }
      const moving = Math.hypot(punch.velocity.x, punch.velocity.z) > 0.2;
      if (!forgetting) {
        if (grooming || !moving) return;
        if (away < 1) {
          doll.grab(handAt()); // he takes it with him as he gets up
          return;
        }
        forgetting = true; // already too far to reach: he'll come back for it
      }
      if (away > STRAY && !strayed) {
        strayed = true;
        if (!everLeft) onFirstLeft(); // the story notices, the first time
        everLeft = true;
      }
      if (strayed && away < PICKUP) doll.grab(handAt()); // he came back for it
    },
    dispose() {
      doll.dispose();
    },
  };
}
