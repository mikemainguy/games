import type { Vec3 } from "./rules";
import type { Phase } from "./world";

/**
 * Punch's plush is his anchor (iss-53bmysb): the one thing in every chapter, and how the story shows
 * holding on. How he holds it (dec-92xxdvn):
 * - hand: dangling from one hand by its paw as he walks, a ragdoll (`ragdoll.ts`);
 * - one-arm: held close at his side while the other hand grooms;
 * - lap: sitting with it in his lap among the troop, from dusk on.
 * From Chapter IV he sometimes sets it down to groom and walks on without it, but always goes back
 * for it (`oranMama.ts`). It is never lost: by dusk it's in his lap. The view draws it (pri-w7jevfq).
 */
export type AnchorPose = "hand" | "one-arm" | "lap";

export interface AnchorState {
  /** In his hand (or arms). False while it's set down. */
  readonly held: boolean;
  readonly pose: AnchorPose;
  /** Where the plush is (its torso). */
  readonly at: Readonly<Vec3>;
  /** Left behind: he's walked on without it, and will go back for it. */
  readonly waiting: boolean;
}

export function anchorPose(phase: Phase, grooming: boolean): AnchorPose {
  if (phase === "won" || phase === "released") return "lap";
  return grooming ? "one-arm" : "hand";
}
