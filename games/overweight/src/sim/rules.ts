/** Pure game rules: plain numbers in, decisions out. No Babylon, so they test in isolation. */

export interface Point2 {
  x: number;
  z: number;
}

/** Below this height the ball has fallen off the platform. */
export const FALL_Y = -3;

export function hasFallen(ballY: number): boolean {
  return ballY < FALL_Y;
}

/** The ball is on the pad when its centre is within `padRadius` horizontally and it is not airborne. */
export function isOnPad(ball: Point2 & { y: number }, pad: Point2, padRadius: number): boolean {
  const dx = ball.x - pad.x;
  const dz = ball.z - pad.z;
  return dx * dx + dz * dz <= padRadius * padRadius && ball.y < 1.5;
}
