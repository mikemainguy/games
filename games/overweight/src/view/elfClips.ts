/** The clips the elf's GLB carries (ELF_MODEL.md), and which one plays when. Pure: no Babylon. */
export const ELF_CLIPS = ["Idle", "Walk", "Carry", "CarryWalk", "Jump", "Grab", "Toss"] as const;
export type ElfClip = (typeof ELF_CLIPS)[number];

/** Clips that play once and stop; the rest loop. Jump holds its last frame until the elf lands. */
export const ONCE: ReadonlySet<ElfClip> = new Set(["Jump", "Grab", "Toss"]);

/** What the elf is doing this frame, as the view sees it. */
export interface ElfPose {
  readonly moving: boolean;
  /** Ground speed, m/s. */
  readonly speed: number;
  readonly holding: boolean;
  readonly grounded: boolean;
}

/** The sim's walking speed (ELF.speed), where Walk and CarryWalk play as authored. */
export const WALK_SPEED = 3.2;

/** The clip for how the elf is now, leaving out the one-shots. Airborne with a load, it keeps its arms up (Carry). */
export function clipFor(pose: ElfPose): ElfClip {
  if (pose.holding) return pose.moving ? "CarryWalk" : "Carry";
  if (!pose.grounded) return "Jump";
  return pose.moving ? "Walk" : "Idle";
}

/** How fast a clip plays: the walks follow the ground speed, within limits; the rest play as authored. */
export function clipRate(clip: ElfClip, speed: number): number {
  if (clip !== "Walk" && clip !== "CarryWalk") return 1;
  return Math.min(1.6, Math.max(0.5, speed / WALK_SPEED));
}

export interface ClipChoice {
  readonly clip: ElfClip;
  /** Start the clip from its first frame this frame: a new jump, grab or toss. */
  readonly restart: boolean;
}

/**
 * Chooses the clip frame by frame. Picking something up plays Grab, and letting go plays Toss, each for its length
 * (`lengths`, seconds; a clip the file lacks is skipped). Leaving the ground starts Jump from the top.
 */
export function createClipChooser(lengths: Readonly<Partial<Record<ElfClip, number>>>) {
  let was: ElfPose | undefined;
  let shot: { clip: ElfClip; until: number } | undefined;
  return {
    next(pose: ElfPose, seconds: number): ClipChoice {
      let restart = false;
      if (was && pose.holding !== was.holding) {
        const clip: ElfClip = pose.holding ? "Grab" : "Toss";
        const length = lengths[clip];
        shot = length ? { clip, until: seconds + length } : undefined;
        restart = shot !== undefined;
      }
      if (shot && seconds >= shot.until) shot = undefined;
      const leftGround = was !== undefined && was.grounded && !pose.grounded;
      was = pose;
      if (shot) return { clip: shot.clip, restart };
      const clip = clipFor(pose);
      return { clip, restart: clip === "Jump" && leftGround };
    },
  };
}
