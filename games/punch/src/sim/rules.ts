/** Pure game rules: plain numbers in, decisions out. No Babylon, so they test in isolation. */

export interface Vec2 {
  x: number;
  z: number;
}

export interface Vec3 extends Vec2 {
  y: number;
}

export const TICKS_PER_SECOND = 60;
/** The day lasts four minutes from Punch's first move. */
export const DAY_TICKS = 4 * 60 * TICKS_PER_SECOND;

/** Punch's top walking speed, m/s. Tiptoeing is a part of it. */
export const WALK_SPEED = 3.6;
/** Faster than this near a shy monkey startles it. */
export const STARTLE_SPEED = 2.2;
/** How near (horizontally, centre to centre) Punch has to be to startle a monkey. */
export const STARTLE_RADIUS = 1.6;
/** Monkeys this far above or below Punch don't notice him rushing. */
export const STARTLE_HEIGHT = 1.2;
/** A startle costs a third of the trust earned. */
export const STARTLE_LOSS = 1 / 3;
/** A startled monkey can't be startled again for 1.5 s. */
export const STARTLE_COOLDOWN_TICKS = 90;
/** How near Punch has to sit to groom a monkey. */
export const GROOM_RADIUS = 1.2;
/** Grooming only works on the same level: the heights of their feet differ by less than this. */
export const GROOM_HEIGHT = 0.6;
/** Punch must be nearly still to groom. */
export const GROOM_MAX_SPEED = 0.8;
/** 2.5 s of grooming fills a monkey's trust. */
export const GROOM_TICKS = 150;

export const horizontalDistance = (a: Vec2, b: Vec2) => Math.hypot(a.x - b.x, a.z - b.z);
export const horizontalSpeed = (v: Vec2) => Math.hypot(v.x, v.z);

/** The change that takes velocity `current` towards `target`, at most `maxChange` long. */
export function steer(current: Vec2, target: Vec2, maxChange: number): Vec2 {
  const dx = target.x - current.x;
  const dz = target.z - current.z;
  const length = Math.hypot(dx, dz);
  if (length <= maxChange) return { x: dx, z: dz };
  return { x: (dx / length) * maxChange, z: (dz / length) * maxChange };
}

/** Velocity towards `to` at `maxSpeed`, slowing over the last stretch and stopping within `arrive`. */
export function seekVelocity(from: Vec2, to: Vec2, maxSpeed: number, arrive = 0.25): Vec2 {
  const dx = to.x - from.x;
  const dz = to.z - from.z;
  const d = Math.hypot(dx, dz);
  if (d <= arrive) return { x: 0, z: 0 };
  const speed = Math.min(maxSpeed, (d - arrive) * 2.5);
  return { x: (dx / d) * speed, z: (dz / d) * speed };
}

/** Standing on something: feet within a few centimetres of the ground beneath, and not flying up or down. */
export function isGrounded(feetY: number, groundY: number, verticalSpeed: number): boolean {
  return feetY - groundY < 0.08 && Math.abs(verticalSpeed) < 1.2;
}

/** Does Punch, moving at `punchSpeed`, startle a shy monkey `distance` away and `dy` above or below? */
export function startles(distance: number, dy: number, punchSpeed: number): boolean {
  return distance < STARTLE_RADIUS && Math.abs(dy) < STARTLE_HEIGHT && punchSpeed > STARTLE_SPEED;
}

/** Can Punch groom a monkey `distance` away, with their feet `dy` apart? */
export function canGroom(distance: number, dy: number): boolean {
  return distance <= GROOM_RADIUS && Math.abs(dy) < GROOM_HEIGHT;
}

export const groomedTrust = (trust: number) => Math.min(1, trust + 1 / GROOM_TICKS);
export const startledTrust = (trust: number) => Math.max(0, trust - STARTLE_LOSS);

/** Where friend number `slot` of `count` waits: on a ring around Punch, so friends never pile on one spot. */
export function ringSlot(slot: number, count: number, radius = 1.1): Vec2 {
  const angle = (slot / Math.max(1, count)) * Math.PI * 2 + Math.PI / 2;
  return { x: Math.cos(angle) * radius, z: Math.sin(angle) * radius };
}

/** Part of the day gone, 0 at dawn to 1 at sunset. */
export const dayFraction = (played: number, dayTicks: number) => Math.min(1, Math.max(0, played / dayTicks));
