import type { MemoryId } from "./layout";

/**
 * The five chapters of Punch's life (dec-xy9rrg6), told through the one continuous day (dec-67axm3h).
 * Each begins when the journey reaches a milestone, and the story only ever moves forward
 * (pri-jg82kvj): nothing the player does can return to an earlier chapter, fail one or reset it.
 * Plain data and numbers; the view owns the titles, the words and the fade (iss-pvva81h).
 */
export const CHAPTERS = ["beginning", "oran-mama", "world-watching", "growing-up", "farewell"] as const;
export type ChapterId = (typeof CHAPTERS)[number];
/** 0 (I, A Difficult Beginning) to 4 (V, Farewell and Legacy). */
export type ChapterIndex = 0 | 1 | 2 | 3 | 4;

/** What the journey has reached so far. Each only ever turns true. */
export interface Milestones {
  /** The day has begun: he's on Monkey Mountain with his plush (II). In the story, after the opening (I) is told. */
  arrived: boolean;
  /** Punch has come near a shy monkey for the first time, and the world is watching him try (III). */
  approached: boolean;
  /** At least one monkey has stayed: he's growing up, fitting in (IV). */
  befriended: boolean;
  /** The whole troop is with him at dusk: the farewell (V). */
  wholeTroop: boolean;
}

export const NO_MILESTONES: Milestones = Object.freeze({ arrived: false, approached: false, befriended: false, wholeTroop: false });

/**
 * The chapter the milestones reach, as a ladder: each chapter needs the one before it, so the story
 * climbs one rung at a time in the order of Punch's life, and a milestone out of turn waits for its rung.
 */
export function chapterReached({ arrived, approached, befriended, wholeTroop }: Milestones): ChapterIndex {
  const rungs = [arrived, approached, befriended, wholeTroop];
  const climbed = rungs.indexOf(false);
  return (climbed === -1 ? rungs.length : climbed) as ChapterIndex;
}

/**
 * Which chapter of his life each memory spot belongs to (the user, 2026-12-12: a ladder, not random order).
 * With chapters on, a spot opens once its chapter has begun and stays open after.
 */
export const MEMORY_CHAPTER: Record<MemoryId, ChapterIndex> = {
  rest: 1, // a quiet corner by the wall: alone, with Oran-Mama
  climb: 1, // the foot of the mountain, so tall when he was small
  watched: 2, // open ground, where the world watched him
  edge: 3, // the edge of where the troop gathers, until someone made room
  lookout: 3, // the top of the mountain: his place, found
};

export const memoryOpen = (memory: MemoryId, chapter: ChapterIndex) => MEMORY_CHAPTER[memory] <= chapter;

/** Forward only: the next chapter is never earlier than the current one. */
export const advanceChapter = (current: ChapterIndex, reached: ChapterIndex): ChapterIndex =>
  (reached > current ? reached : current) as ChapterIndex;
