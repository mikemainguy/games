/**
 * What the player is doing during one tick. The view turns keys into this; the sim never reads devices itself
 * (pri-w7jevfq). Co-op will give each elf its own.
 */
export interface Input {
  /** Walk left (-1) to right (+1), in the world (the view turns camera-relative keys into this). */
  x: number;
  /** Walk back (-1) to forward (+1). */
  z: number;
  /** Jump, while held (it jumps once per landing). */
  jump: boolean;
  /** Pick up, or put down (toss), on the tick it's pressed. */
  grab: boolean;
}

export const IDLE: Input = Object.freeze({ x: 0, z: 0, jump: false, grab: false });

/** Clamps each axis to [-1, 1], so no device can push harder than a full key press. */
export function clampInput({ x, z, jump, grab }: Input): Input {
  const clamp = (v: number) => (Number.isFinite(v) ? Math.max(-1, Math.min(1, v)) : 0);
  return { x: clamp(x), z: clamp(z), jump: !!jump, grab: !!grab };
}
