/** What the browser remembers: the best tower height, in centimetres. */

export type ProgressStore = Pick<Storage, "getItem" | "setItem">;

export interface Progress {
  readonly best: number | undefined;
  /** Records a finished run's height. Returns true if it beat the best. */
  finish(centimetres: number): boolean;
}

export const BEST_KEY = "teeter:best-cm";

/** Storage can be missing or throw (private mode, full): then the best lasts for this page only. */
export function createProgress(store: ProgressStore | undefined): Progress {
  let best: number | undefined;
  try {
    const value = Number(store?.getItem(BEST_KEY));
    best = Number.isInteger(value) && value > 0 ? value : undefined;
  } catch {
    best = undefined;
  }
  return {
    get best() {
      return best;
    },
    finish(centimetres) {
      if (centimetres <= 0 || (best !== undefined && centimetres <= best)) return false;
      best = centimetres;
      try {
        store?.setItem(BEST_KEY, String(centimetres));
      } catch {
        // kept in memory only
      }
      return true;
    },
  };
}
