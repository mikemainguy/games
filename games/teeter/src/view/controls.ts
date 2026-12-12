import type { Input } from "../sim/input";

/**
 * Turns a screen-relative input (x: screen right, z: screen up) into world
 * axes for an ArcRotateCamera at `alpha`: up moves away from the camera, so
 * the controls keep their meaning however the view is turned.
 */
export function screenToWorld(screen: Input, alpha: number): Input {
  // The camera sits at (cos α, sin α) from its target, so forward is the opposite way.
  const forward = { x: -Math.cos(alpha), z: -Math.sin(alpha) };
  const right = { x: forward.z, z: -forward.x };
  const round = (v: number) => Math.round(v * 1e9) / 1e9 + 0; // + 0 turns -0 into 0
  return {
    ...screen,
    x: round(screen.x * right.x + screen.z * forward.x),
    z: round(screen.x * right.z + screen.z * forward.z),
  };
}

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
  const raw = new URLSearchParams(search).get("drop");
  const value = raw === null ? Number.NaN : Number(raw);
  if (!Number.isFinite(value)) return DROP_GAP[controls];
  return Math.max(DROP_GAP_RANGE[0], Math.min(DROP_GAP_RANGE[1], value));
}
