/**
 * What the player is doing during one tick. The view turns keys or touches
 * into this; the sim never reads devices itself (pri-w7jevfq).
 */
export interface Input {
  /** Push left (-1) to right (+1). */
  x: number;
  /** Push back (-1) to forward (+1). */
  z: number;
}

export const IDLE: Input = Object.freeze({ x: 0, z: 0 });

/** Clamps each axis to [-1, 1], so no device can push harder than a full key press. */
export function clampInput({ x, z }: Input): Input {
  const clamp = (v: number) => (Number.isFinite(v) ? Math.max(-1, Math.min(1, v)) : 0);
  return { x: clamp(x), z: clamp(z) };
}
