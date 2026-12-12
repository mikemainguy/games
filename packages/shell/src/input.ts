/**
 * Turns a screen-relative input (x: screen right, z: screen up) into world axes for an
 * ArcRotateCamera at `alpha`: up pushes away from the camera, so controls keep their meaning
 * however the view turns. Other fields of the input pass through unchanged.
 */
export function screenToWorld<T extends { x: number; z: number }>(screen: T, alpha: number): T {
  // The camera sits at (cos α, sin α) from its target, so forward is the opposite way.
  const forward = { x: -Math.cos(alpha), z: -Math.sin(alpha) };
  const right = { x: forward.z, z: -forward.x };
  const round = (v: number) => Math.round(v * 1e9) / 1e9 + 0; // + 0 turns -0 into 0
  return {
    ...screen,
    x: round(screen.x * right.x + screen.z * forward.x),
    z: round(screen.x * right.z + screen.z * forward.z),
  };
}
