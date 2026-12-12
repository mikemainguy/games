/** Pure game rules: plain numbers in, decisions out. No Babylon, so they test in isolation. */

export interface Vec2 {
  x: number;
  z: number;
}

export interface Vec3 extends Vec2 {
  y: number;
}

export const TICKS_PER_SECOND = 60;
/** Punch's top walking speed, m/s. */
export const WALK_SPEED = 3.6;
/** The first time Punch comes this near a shy monkey, the story notices: he's reaching out. */
export const APPROACH_RADIUS = 3;
/** Punch finds a memory spot by standing this near it, on its level. */
export const MEMORY_RADIUS = 1.2;
export const MEMORY_HEIGHT = 0.7;
/** After the whole troop is with him, the troop gathers for this long before Punch can let his lantern go. */
export const GATHER_TICKS = 120;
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

/** Can Punch groom a monkey `distance` away, with their feet `dy` apart? */
export function canGroom(distance: number, dy: number): boolean {
  return distance <= GROOM_RADIUS && Math.abs(dy) < GROOM_HEIGHT;
}

export const groomedTrust = (trust: number) => Math.min(1, trust + 1 / GROOM_TICKS);

/** Where friend number `slot` of `count` waits: on a ring around Punch, so friends never pile on one spot. */
export function ringSlot(slot: number, count: number, radius = 1.1): Vec2 {
  const angle = (slot / Math.max(1, count)) * Math.PI * 2 + Math.PI / 2;
  return { x: Math.cos(angle) * radius, z: Math.sin(angle) * radius };
}

/** How far the story has come, 0 (alone, morning) to 1 (the whole troop, dusk): the view sets the sun from it. */
export const storyProgress = (friends: number, troopSize: number) => (troopSize === 0 ? 1 : Math.min(1, Math.max(0, friends / troopSize)));
