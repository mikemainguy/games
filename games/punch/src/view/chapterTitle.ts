import type { ChapterIndex } from "../sim/chapters";

/** The chapters of Punch's life, shown softly as each begins (dec-xy9rrg6, from the user's outline). */
export const CHAPTER_TITLES: Record<ChapterIndex, string> = {
  0: "I · A Difficult Beginning · July 2025",
  1: "II · Oran-Mama · January 2026",
  2: "III · The World Watching · February 2026",
  3: "IV · Growing Up · Spring 2026",
  4: "V · Farewell · December 2026",
};

/** A title fades in, rests, then fades out: never a cut, never a stop (dec-8gmkvqv). */
export const TITLE_FADE_IN_MS = 1500;
export const TITLE_HOLD_MS = 3500;
export const TITLE_FADE_OUT_MS = 2000;
export const TITLE_MS = TITLE_FADE_IN_MS + TITLE_HOLD_MS + TITLE_FADE_OUT_MS;

/** 0–1 opacity of a title `ms` after it began: a smooth ramp up, a rest, a smooth ramp down. */
export function titleOpacity(ms: number): number {
  if (ms <= 0 || ms >= TITLE_MS) return 0;
  const ease = (t: number) => t * t * (3 - 2 * t); // smoothstep: no jump at either end
  if (ms < TITLE_FADE_IN_MS) return ease(ms / TITLE_FADE_IN_MS);
  if (ms < TITLE_FADE_IN_MS + TITLE_HOLD_MS) return 1;
  return ease((TITLE_MS - ms) / TITLE_FADE_OUT_MS);
}

export interface ChapterTitle {
  readonly text: string;
  readonly opacity: number;
  /** Per frame, with `ms` of real time (0 while paused, so a title waits through a pause). */
  update(chapter: ChapterIndex, ms: number): void;
}

/**
 * The view's half of the transition engine (iss-pvva81h): when the sim's chapter moves on, its title
 * fades in over the scene while play carries on. The first chapter's title shows as the day begins.
 * A chapter that arrives while another title is showing waits its turn, so no title is cut short.
 */
export function createChapterTitle(): ChapterTitle {
  let shown: ChapterIndex | undefined;
  const waiting: ChapterIndex[] = [];
  let ms = 0;
  let last: ChapterIndex | undefined;
  return {
    get text() {
      return shown === undefined ? "" : CHAPTER_TITLES[shown];
    },
    get opacity() {
      return shown === undefined ? 0 : titleOpacity(ms);
    },
    update(chapter, step) {
      if (last === undefined || chapter > last) {
        for (let c = last === undefined ? chapter : last + 1; c <= chapter; c++) waiting.push(c as ChapterIndex);
        last = chapter;
      }
      if (shown !== undefined) ms += step;
      if (shown !== undefined && ms < TITLE_MS) return;
      shown = waiting.shift();
      ms = 0;
    },
  };
}
