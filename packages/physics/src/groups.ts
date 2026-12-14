/**
 * Collision groups every game uses the same way. A shape's `filterMembershipMask` says which group it's in and its
 * `filterCollideMask` which groups it touches; two shapes collide only if each is in a group the other touches.
 * Rapier has 16 groups; games number their own from 0x8 up.
 */
export const COLLISION_GROUPS = {
  /** The ground and everything fixed: walls, rocks, houses. */
  terrain: 0x1,
  /** What moves about the world: characters, vehicles. */
  mover: 0x2,
  /** A ragdoll's parts (ragdoll.ts): they lie on the terrain but pass through movers, so they never push them. */
  ragdoll: 0x4,
} as const;
