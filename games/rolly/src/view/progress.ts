import { type StoreLike, createBest, createSafeStore } from "@g/shell";

/** What the browser remembers (dec-egqw12v): the furthest level unlocked and a best time per level. */

export type ProgressStore = StoreLike;

export interface Progress {
  /** How many levels can be played: 1 until the first is finished. */
  readonly unlocked: number;
  /** The best time on a level (index from 0), in ticks. */
  best(level: number): number | undefined;
  /** Records a finished level, unlocking the next. Returns true if the time beat the best. */
  finish(level: number, ticks: number): boolean;
}

/**
 * Saved under the keys existing players already have: "rolly:unlocked" and "rolly:best-ticks:<level>".
 * Storage can be missing or throw (private mode, full): then progress lasts for this page only (@g/shell).
 */
export function createProgress(storage: ProgressStore | undefined, levelCount: number): Progress {
  const store = createSafeStore(storage, "rolly");
  let unlocked = Math.min(store.readCount("unlocked") ?? 1, levelCount);
  const bests = Array.from({ length: levelCount }, (_, i) => createBest(store, `best-ticks:${i}`, "lower"));
  return {
    get unlocked() {
      return unlocked;
    },
    best: (level) => bests[level]?.value,
    finish(level, ticks) {
      if (level + 2 > unlocked && level + 1 < levelCount) {
        unlocked = level + 2;
        store.write("unlocked", unlocked);
      }
      return bests[level]?.offer(ticks) ?? false;
    },
  };
}
