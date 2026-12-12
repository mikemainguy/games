import { type Best, type StoreLike, createBest, createSafeStore } from "@g/shell";

/** The saved best tower, in centimetres, under "teeter:best-cm" (the key saves already use). */
export const createProgress = (store: StoreLike | undefined): Best => createBest(createSafeStore(store, "teeter"), "best-cm", "higher");
