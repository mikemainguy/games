import type { Phase } from "./world";

/**
 * Punch's plush is his anchor (iss-53bmysb): the one thing in every chapter, and how the story shows
 * holding on. He never lets go of it, so `held` is always true; only how he holds it changes.
 * - hug: both arms round it, the way he walks through the day;
 * - one-arm: tucked under one arm while the other hand grooms;
 * - lap: sitting with it in his lap among the troop, from dusk on.
 * The sim says which; the view (src/view/plush.ts) draws it.
 */
export type AnchorPose = "hug" | "one-arm" | "lap";

export interface AnchorState {
  readonly held: true;
  readonly pose: AnchorPose;
}

export function anchorPose(phase: Phase, grooming: boolean): AnchorPose {
  if (phase === "won" || phase === "released") return "lap";
  return grooming ? "one-arm" : "hug";
}
