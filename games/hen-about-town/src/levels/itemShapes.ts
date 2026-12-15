import made from "./itemShapes.json";
import type { ItemKind } from "./types";

/**
 * Items that are physics bodies (pri-zwekg6t), as scripts/items.py exported them from the user's .blend files
 * (media/chicken/Megaphone/megaphone.blend): each one's GLB is assets/<kind>.glb. In itemShapes.json, pasted from the
 * script's output, not written by hand, in glTF's frame (y up, front +z, metres): its convex hull, the body it
 * collides as, `grab`, where her beak holds it (the pivot of the joint she carries it by), and `centre`, its centre
 * of mass.
 */
export interface ItemShape {
  hull: readonly (readonly number[])[];
  grab: readonly number[];
  /** Where its weight is: carried, it dangles with this straight under `grab`. */
  centre: readonly number[];
}

export const ITEM_SHAPES: Readonly<Partial<Record<ItemKind, ItemShape>>> = made;

/** Where `grab` is in Babylon's frame (the glTF loader mirrors x). */
export const grabPoint = (s: ItemShape): [number, number, number] => [-s.grab[0]!, s.grab[1]!, s.grab[2]!];
/** Where `centre` is in Babylon's frame. */
export const centrePoint = (s: ItemShape): [number, number, number] => [-s.centre[0]!, s.centre[1]!, s.centre[2]!];
