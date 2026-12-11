import type { Input } from "../sim/input";

/**
 * Turns a screen-relative input (x: screen right, z: screen up) into world axes
 * for an ArcRotateCamera at `alpha`: up pushes away from the camera.
 */
export function screenToWorld(screen: Input, alpha: number): Input {
  // The camera sits at (cos α, sin α) from its target, so forward is the opposite way.
  const forward = { x: -Math.cos(alpha), z: -Math.sin(alpha) };
  const right = { x: forward.z, z: -forward.x };
  const round = (v: number) => Math.round(v * 1e9) / 1e9 + 0; // + 0 turns -0 into 0
  return {
    x: round(screen.x * right.x + screen.z * forward.x),
    z: round(screen.x * right.z + screen.z * forward.z),
    jump: screen.jump,
  };
}

/**
 * This tick's world input: keys (screen-relative) plus, on a phone, tilt and the lift/tap jump.
 * Keys keep working on a phone with a keyboard.
 */
export function combineInput(keys: Input, motion: { tilt: { x: number; y: number }; jump: boolean } | undefined, alpha: number): Input {
  const input = screenToWorld({ ...keys, jump: keys.jump || (motion?.jump ?? false) }, alpha);
  if (motion && (motion.tilt.x !== 0 || motion.tilt.y !== 0)) {
    const tilt = screenToWorld({ x: motion.tilt.x, z: motion.tilt.y, jump: false }, alpha);
    input.tilt = { x: tilt.x, z: tilt.z };
  }
  return input;
}
