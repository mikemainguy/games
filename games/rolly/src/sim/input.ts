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
  /**
   * Phone tilt (iss-agpghyn): which way gravity leans, in world axes, as the sine of
   * the tilt angle. Pulls the ball sideways at g times this. Missing means level.
   */
  tilt?: { x: number; z: number };
}

export const IDLE: Input = Object.freeze({ x: 0, z: 0, jump: false });

/** The steepest tilt the sim accepts: sin 30°. */
export const MAX_TILT = 0.5;

const finite = (v: number) => (Number.isFinite(v) ? v : 0);

/** Clamps each push axis to [-1, 1] and the tilt to MAX_TILT, so no device can do more than intended. */
export function clampInput({ x, z, jump, tilt }: Input): Input {
  const clamp = (v: number) => Math.max(-1, Math.min(1, finite(v)));
  const input: Input = { x: clamp(x), z: clamp(z), jump: jump === true };
  if (tilt) {
    const tx = finite(tilt.x);
    const tz = finite(tilt.z);
    const scale = Math.min(1, MAX_TILT / (Math.hypot(tx, tz) || 1));
    if (tx !== 0 || tz !== 0) input.tilt = { x: tx * scale, z: tz * scale };
  }
  return input;
}

export function isIdle({ x, z, jump, tilt }: Input): boolean {
  return x === 0 && z === 0 && !jump && (!tilt || (tilt.x === 0 && tilt.z === 0));
}
