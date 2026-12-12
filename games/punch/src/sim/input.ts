/**
 * What Punch is doing during one tick, in world axes. The view turns keys (in
 * screen directions) into this; the sim never reads devices (pri-w7jevfq).
 */
export interface Input {
  /** Walk west (-1) to east (+1). */
  x: number;
  /** Walk south (-1) to north (+1). */
  z: number;
  /** Jump is held. Punch jumps on the press, not while it's held. At the end, the press lets his lantern go. */
  jump: boolean;
  /** Groom is held: Punch sits and grooms the shy monkey beside him. */
  groom: boolean;
}

export const IDLE: Input = Object.freeze({ x: 0, z: 0, jump: false, groom: false });

const finite = (v: number) => (Number.isFinite(v) ? v : 0);

/** Limits the walk to unit length (diagonals are no faster) and zeroes junk, so no device can do more than intended. */
export function clampInput({ x, z, jump, groom }: Input): Input {
  const fx = finite(x);
  const fz = finite(z);
  const scale = Math.min(1, 1 / (Math.hypot(fx, fz) || 1));
  return { x: fx * scale, z: fz * scale, jump: jump === true, groom: groom === true };
}

export function isIdle({ x, z, jump, groom }: Input): boolean {
  return x === 0 && z === 0 && !jump && !groom;
}
