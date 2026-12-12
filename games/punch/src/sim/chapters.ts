import type { MemoryId } from "./layout";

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

/**
 * The chapter the milestones reach, as a ladder: each chapter needs the one before it, so the story
 * climbs one rung at a time in the order of Punch's life, and a milestone out of turn waits for its rung.
 */
export function chapterReached({ approached, befriended, wholeTroop, released }: Milestones): ChapterIndex {
  const rungs = [approached, befriended, wholeTroop, released];
  const climbed = rungs.indexOf(false);
  return (climbed === -1 ? rungs.length : climbed) as ChapterIndex;
}

/**
 * Which chapter of his life each memory spot belongs to (the user, 2026-12-12: a ladder, not random order).
 * With chapters on, a spot opens once its chapter has begun and stays open after.
 */
export const MEMORY_CHAPTER: Record<MemoryId, ChapterIndex> = {
  rest: 0, // a quiet corner by the fence: alone, with his plush
  watched: 0, // open ground, where the world watched him
  climb: 1, // the foot of the mountain: the first crossings
  edge: 1, // the edge of where the troop gathers
  lookout: 2, // the top of the mountain: his place, found
};

export const memoryOpen = (memory: MemoryId, chapter: ChapterIndex) => MEMORY_CHAPTER[memory] <= chapter;

/** Forward only: the next chapter is never earlier than the current one. */
export const advanceChapter = (current: ChapterIndex, reached: ChapterIndex): ChapterIndex =>
  (reached > current ? reached : current) as ChapterIndex;
