/** What the browser remembers (dec-egqw12v): the furthest level unlocked and a best time per level. */

export type ProgressStore = Pick<Storage, "getItem" | "setItem">;

export interface Progress {
  /** How many levels can be played: 1 until the first is finished. */
  readonly unlocked: number;
  /** The best time on a level (index from 0), in ticks. */
  best(level: number): number | undefined;
  /** Records a finished level, unlocking the next. Returns true if the time beat the best. */
  finish(level: number, ticks: number): boolean;
}

const UNLOCKED_KEY = "rolly:unlocked";
const bestKey = (level: number) => `rolly:best-ticks:${level}`;

/** Storage can be missing or throw (private mode, full): then progress lasts for this page only. */
export function createProgress(store: ProgressStore | undefined, levelCount: number): Progress {
  const read = (key: string) => {
    try {
      const value = Number(store?.getItem(key));
      return Number.isInteger(value) && value > 0 ? value : undefined;
    } catch {
      return undefined;
    }
  };
  const write = (key: string, value: number) => {
    try {
      store?.setItem(key, String(value));
    } catch {
      // kept in memory only
    }
  };

  let unlocked = Math.min(read(UNLOCKED_KEY) ?? 1, levelCount);
  const bests = Array.from({ length: levelCount }, (_, i) => read(bestKey(i)));

  return {
    get unlocked() {
      return unlocked;
    },
    best: (level) => bests[level],
    finish(level, ticks) {
      if (level + 2 > unlocked && level + 1 < levelCount) {
        unlocked = level + 2;
        write(UNLOCKED_KEY, unlocked);
      }
      const old = bests[level];
      if (old !== undefined && ticks >= old) return false;
      bests[level] = ticks;
      write(bestKey(level), ticks);
      return true;
    },
  };
}
