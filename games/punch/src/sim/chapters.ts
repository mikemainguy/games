/**
 * The five chapters of Punch's day (dec-67axm3h): phases of the one continuous day, not scenes.
 * Each begins when the journey reaches a milestone, and the story only ever moves forward
 * (pri-jg82kvj): nothing the player does can return to an earlier chapter, fail one or reset it.
 * Plain data and numbers; the view owns the titles and the fade (iss-pvva81h).
 */
export const CHAPTERS = ["first-light", "friction", "resilience", "threshold", "horizon"] as const;
export type ChapterId = (typeof CHAPTERS)[number];
/** 0 (I, First Light & Anchor) to 4 (V, The Unknowable Horizon). */
export type ChapterIndex = 0 | 1 | 2 | 3 | 4;

/** What the journey has reached so far. Each only ever turns true. */
export interface Milestones {
  /** Punch has come near a shy monkey for the first time: he's reaching out (II). */
  approached: boolean;
  /** At least one monkey has stayed (III). */
  befriended: boolean;
  /** The whole troop is with him at dusk (IV). */
  wholeTroop: boolean;
  /** He has let his lantern go (V). */
  released: boolean;
}

export const NO_MILESTONES: Milestones = Object.freeze({ approached: false, befriended: false, wholeTroop: false, released: false });

/** The chapter the milestones reach: the furthest one, so a later milestone never waits on an earlier one. */
export function chapterReached({ approached, befriended, wholeTroop, released }: Milestones): ChapterIndex {
  if (released) return 4;
  if (wholeTroop) return 3;
  if (befriended) return 2;
  return approached ? 1 : 0;
}

/** Forward only: the next chapter is never earlier than the current one. */
export const advanceChapter = (current: ChapterIndex, reached: ChapterIndex): ChapterIndex =>
  (reached > current ? reached : current) as ChapterIndex;
