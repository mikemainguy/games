/** The part of localStorage the shell uses. */
export type StoreLike = Pick<Storage, "getItem" | "setItem">;

export interface SafeStore {
  /** A positive integer saved under `key`, or undefined if missing or unusable. */
  readCount(key: string): number | undefined;
  write(key: string, value: number): void;
}

/**
 * Browser storage under one game's prefix ("rolly" → "rolly:<key>"). Storage can be missing or
 * throw (private mode, full): then reads find nothing and writes last for this page only.
 */
export function createSafeStore(store: StoreLike | undefined, prefix: string): SafeStore {
  return {
    readCount(key) {
      try {
        const value = Number(store?.getItem(`${prefix}:${key}`));
        return Number.isInteger(value) && value > 0 ? value : undefined;
      } catch {
        return undefined;
      }
    },
    write(key, value) {
      try {
        store?.setItem(`${prefix}:${key}`, String(value));
      } catch {
        // kept in memory only
      }
    },
  };
}

export interface Best {
  readonly value: number | undefined;
  /** Records a result. Returns true, and saves it, if it beats the best. */
  offer(result: number): boolean;
}

/** A saved best: the lowest (a time) or the highest (a height), as a positive integer. */
export function createBest(store: SafeStore, key: string, better: "lower" | "higher"): Best {
  let value = store.readCount(key);
  return {
    get value() {
      return value;
    },
    offer(result) {
      if (!Number.isInteger(result) || result <= 0) return false;
      if (value !== undefined && (better === "lower" ? result >= value : result <= value)) return false;
      value = result;
      store.write(key, result);
      return true;
    },
  };
}
