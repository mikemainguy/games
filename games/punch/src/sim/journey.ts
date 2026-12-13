import type { EventBus } from "@g/core";
import { type AnchorPose, anchorPose } from "./anchor";
import { type ChapterIndex, type Milestones, NO_MILESTONES, advanceChapter, chapterReached } from "./chapters";
import type { Phase, WorldEvents } from "./world";

export interface Journey {
  readonly chapter: ChapterIndex;
  readonly pose: AnchorPose;
  /** A milestone was reached this tick: moves to a later chapter if it opens one, never back. */
  reach(milestone: keyof Milestones, tick: number): void;
  /** After the rules each tick: how Punch holds his plush now. */
  hold(phase: Phase, grooming: boolean, tick: number): void;
}

/** Tracks where the day's story is (iss-pvva81h) and how Punch holds his anchor (iss-53bmysb), and says when either changes. */
export function createJourney(events: EventBus<WorldEvents>): Journey {
  let milestones: Milestones = NO_MILESTONES;
  let chapter: ChapterIndex = 0;
  let pose: AnchorPose = "hand";
  return {
    get chapter() {
      return chapter;
    },
    get pose() {
      return pose;
    },
    reach(milestone, tick) {
      milestones = { ...milestones, [milestone]: true };
      const next = advanceChapter(chapter, chapterReached(milestones));
      if (next === chapter) return;
      chapter = next;
      events.emit("chapter", { tick, chapter });
    },
    hold(phase, grooming, tick) {
      const next = anchorPose(phase, grooming);
      if (next === pose) return;
      pose = next;
      events.emit("anchor", { tick, pose });
    },
  };
}
