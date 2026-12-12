import { numberParam } from "@g/shell";

/** One press of Z / C, or the view buttons, turns the camera this far. */
export const VIEW_STEP = Math.PI / 4;

/** Z turns the view one way, C the other; anything else is not a view key. */
export function viewTurnForKey(key: string): -1 | 1 | undefined {
  const k = key.toLowerCase();
  return k === "z" ? -1 : k === "c" ? 1 : undefined;
}

/** Desktop drops from higher than a phone; `?drop=` overrides both, within reason. */
export const DROP_GAP = { keys: 1.5, touch: 0.6 } as const;
export const DROP_GAP_RANGE = [0.3, 3] as const;

export function dropGapFor(search: string, controls: keyof typeof DROP_GAP): number {
  return numberParam(search, "drop", { min: DROP_GAP_RANGE[0], max: DROP_GAP_RANGE[1] }) ?? DROP_GAP[controls];
}
