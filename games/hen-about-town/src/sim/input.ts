/**
 * What Mabel does in one tick, in world axes. The view turns keys into this (turn-and-walk steering);
 * the sim never reads devices.
 */
export interface Input {
  /** Walk west (-1) to east (+1). */
  x: number;
  /** Walk south (-1) to north (+1). */
  z: number;
  /** Flap is held: she flaps on the press, and glides while it's held. */
  flap: boolean;
}

export const IDLE: Input = Object.freeze({ x: 0, z: 0, flap: false });

const finite = (v: number) => (Number.isFinite(v) ? v : 0);

/** Limits the walk to unit length (diagonals are no faster) and zeroes junk, so no device can do more than intended. */
export function clampInput({ x, z, flap }: Input): Input {
  const fx = finite(x);
  const fz = finite(z);
  const scale = Math.min(1, 1 / (Math.hypot(fx, fz) || 1));
  return { x: fx * scale, z: fz * scale, flap: flap === true };
}
