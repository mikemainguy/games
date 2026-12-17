import { COLLISION_GROUPS } from "@g/physics";

/**
 * Who collides with whom. `terrain` and `mover` are the shared groups (@g/physics); the game's own start at 0x8.
 * - **mechanism:** beams and rods, set into walls; they touch nothing, so they swing freely through them.
 * - **pan:** pans, cages and baskets: things rest in them and the elf stands in them; they stop on the floor.
 * - **load:** everything that can be carried, pushed or rolled.
 */
export const GROUPS = {
  terrain: COLLISION_GROUPS.terrain,
  mover: COLLISION_GROUPS.mover,
  mechanism: 0x8,
  pan: 0x10,
  load: 0x20,
} as const;

/** What each group collides with. Two shapes touch only if each is in a group the other collides with. */
export const COLLIDES = {
  terrain: GROUPS.mover | GROUPS.pan | GROUPS.load,
  mover: GROUPS.terrain | GROUPS.pan | GROUPS.load,
  mechanism: 0,
  pan: GROUPS.terrain | GROUPS.mover | GROUPS.load,
  load: GROUPS.terrain | GROUPS.mover | GROUPS.pan | GROUPS.load,
} as const;

export type Group = keyof typeof GROUPS;

/** Puts a shape in a group, colliding as that group does. */
export function inGroup(shape: { filterMembershipMask: number; filterCollideMask: number }, group: Group): void {
  shape.filterMembershipMask = GROUPS[group];
  shape.filterCollideMask = COLLIDES[group];
}
