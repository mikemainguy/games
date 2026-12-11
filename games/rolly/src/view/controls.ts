import type { Input } from "../sim/input";

/**
 * Turns a screen-relative input (x: screen right, z: screen up) into world axes
 * for an ArcRotateCamera at `alpha`: up pushes away from the camera.
 */
export function screenToWorld(screen: Input, alpha: number): Input {
  // The camera sits at (cos α, sin α) from its target, so forward is the opposite way.
  const forward = { x: -Math.cos(alpha), z: -Math.sin(alpha) };
  const right = { x: forward.z, z: -forward.x };
  const round = (v: number) => Math.round(v * 1e9) / 1e9;
  return {
    x: round(screen.x * right.x + screen.z * forward.x),
    z: round(screen.x * right.z + screen.z * forward.z),
    jump: screen.jump,
  };
}
