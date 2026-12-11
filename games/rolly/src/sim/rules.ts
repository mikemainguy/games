/** Pure game rules: plain numbers in, decisions out. No Babylon, so they test in isolation. */

export const BALL_RADIUS = 0.4;
/** Below this height the ball has fallen off the island and is respawned. */
export const FALL_Y = -4;
/** Ticks added to the run for each fall: 3 s at 60 ticks/s. */
export const FALL_PENALTY_TICKS = 180;
/** The ball takes a coin when their centres are this close. */
export const PICKUP_DISTANCE = 1;

export function hasFallen(ballY: number): boolean {
  return ballY < FALL_Y;
}

/**
 * The ball is grounded when its bottom rests on the top of the block under its centre.
 * `ground` is that block's top, or undefined over a hole.
 */
export function isGrounded(ballY: number, ground: number | undefined): boolean {
  if (ground === undefined) return false;
  const gap = ballY - BALL_RADIUS - ground;
  return gap > -0.3 && gap < 0.08;
}

export function touchesCoin(ball: { x: number; y: number; z: number }, coin: { x: number; y: number; z: number }): boolean {
  const dx = ball.x - coin.x;
  const dy = ball.y - coin.y;
  const dz = ball.z - coin.z;
  return dx * dx + dy * dy + dz * dz <= PICKUP_DISTANCE * PICKUP_DISTANCE;
}
