/**
 * What the player is doing during one tick, in world axes. The view turns keys
 * (in screen directions) into this; the sim never reads devices (pri-w7jevfq).
 */
export interface Input {
  /** Push west (-1) to east (+1). */
  x: number;
  /** Push south (-1) to north (+1). */
  z: number;
  /** Jump is held. The sim jumps on the press, not while it's held. */
  jump: boolean;
}

export const IDLE: Input = Object.freeze({ x: 0, z: 0, jump: false });

/** Clamps each axis to [-1, 1], so no device can push harder than a full key press. */
export function clampInput({ x, z, jump }: Input): Input {
  const clamp = (v: number) => (Number.isFinite(v) ? Math.max(-1, Math.min(1, v)) : 0);
  return { x: clamp(x), z: clamp(z), jump: jump === true };
}

export function isIdle({ x, z, jump }: Input): boolean {
  return x === 0 && z === 0 && !jump;
}
