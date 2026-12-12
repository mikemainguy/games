import { screenToWorld } from "@g/shell";
import type { Input } from "../sim/input";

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
