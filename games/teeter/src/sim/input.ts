/**
 * What the player is doing during one tick. The view turns keys or touches
 * into this; the sim never reads devices itself (pri-w7jevfq).
 */
export interface Input {
  /** Move the dropper left (-1) to right (+1), in world axes. */
  x: number;
  /** Move the dropper back (-1) to forward (+1), in world axes. */
  z: number;
  /** Turn the hanging block a quarter turn: -1 one way, +1 the other. Acts on the press. */
  turn: -1 | 0 | 1;
  /** Drop the hanging block. Acts on the press. */
  drop: boolean;
}

export const IDLE: Input = Object.freeze({ x: 0, z: 0, turn: 0, drop: false });

/** Clamps each axis to [-1, 1], so no device can move faster than a full key press. */
export function clampInput({ x, z, turn, drop }: Input): Input {
  const clamp = (v: number) => (Number.isFinite(v) ? Math.max(-1, Math.min(1, v)) : 0);
  return { x: clamp(x), z: clamp(z), turn: turn === 1 || turn === -1 ? turn : 0, drop: drop === true };
}
