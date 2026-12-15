import type { BuildingKind } from "./buildingKinds";
import type { TreeKind } from "./treeKinds";
import type { Settings } from "../settings";

/** A spot in town, in metres: x runs east, z north. The game works out the ground under it (a sidewalk's curb, say). */
export interface Spot {
  x: number;
  z: number;
}

/** Who can live in town: each kind has its own model (rooster.glb, goose.glb, goat.glb, fox.glb, raven.glb). */
export type CharacterKind = "rooster" | "goose" | "goat" | "fox" | "raven";
/** What Mabel can carry: each has its own shape in the view (items.ts). */
export type ItemKind = "letter" | "seed" | "can" | "megaphone" | "mug";

/** A building from the western pack. Its footprint is its own (buildings.json), turned by `facing`. */
export interface Building {
  /** What the town calls it: "Barnaby's store". */
  name: string;
  kind: BuildingKind;
  /** The middle of its footprint. */
  at: Spot;
  /** Which way its front faces, in degrees, a multiple of 90: 0 north, 90 east, 180 south (the default), 270 west. */
  facing?: number;
}

/** A tree (src/levels/treeKinds.ts): she bumps into its trunk; its crown is only to look at. */
export interface Tree {
  kind: TreeKind;
  /** Where its trunk stands. */
  at: Spot;
  /** Bigger or smaller than its kind (1, the default, is as trees.json has it). */
  scale?: number;
  /** How far round it's turned, in degrees. By default each tree in the list is turned differently. */
  turn?: number;
}

export interface Character {
  /** What errands call them by. Not "coop", which is Mabel's home. */
  id: string;
  name: string;
  kind: CharacterKind;
  at: Spot;
  /** Which way they face when she's not near, in degrees: 0 north, 90 east, 180 south (the default), 270 west. */
  facing?: number;
  /** If given, they wander within this many metres of `at` (stopping when she's near): she has to find them. */
  wander?: number;
}

/** One thing to carry today. Every item is out from the start (unless it waits `after` another); she carries one at a time. */
export interface ItemSpec {
  /** What other items' `after` call it by. */
  id: string;
  kind: ItemKind;
  /** How it reads in the HUD: "the letter". */
  name: string;
  /**
   * Where it starts: "mabel" (in her beak, at most one item), a character's id or "coop" (handed over when she walks
   * up), a spot (lying on the ground), or a list of those, spots and ids mixed (not "mabel"): one is picked each
   * day, by the day's seed.
   */
  from: string | Spot | (string | Spot)[];
  /** Where it goes: a character's id or "coop" (handed over), or a spot (she puts it down there, and it stays). */
  to: string | Spot;
  /** Out of reach (still with whoever has it, or hidden) till the item with this id is delivered: for a story told in order. */
  after?: string;
  /** The HUD while it's waiting for her: "Fetch the seed from Barnaby." (By default from its name and who has it.) */
  find?: string;
  /** The HUD while she carries it: "Take the letter to Barnaby the rooster, across Mill Road." */
  deliver: string;
  /** What's said when she gets it (a character handing it over, or finding it). */
  pickupLine?: string;
  /** What's said when she delivers it. */
  deliveryLine: string;
}

/** Only the settings a level changes: the rest stay as src/settings.ts has them. */
export type DeepPartial<T> = { [K in keyof T]?: T[K] extends readonly unknown[] ? T[K] : T[K] extends object ? DeepPartial<T[K]> : T[K] };

/** One day in Puddleford: the story, who's where, and what she has to do. The town itself is the same every day. */
export interface Level {
  /** The title card, before she sets off. */
  intro: { title: string; text: string };
  /** Where she starts, and which way she faces (degrees, as a character's; 0, north, by default). */
  start: Spot & { facing?: number };
  /** Her coop door: home, where the chicks go in and where "coop" errands end. */
  coop: Spot;
  /** The neighbours: any number of roosters, geese, goats, foxes and ravens. */
  characters: Character[];
  /** Where each lost chick waits. */
  chicks: Spot[];
  /** The things to carry today, where each starts and where it goes. */
  items: ItemSpec[];
  /** The town's buildings: which of the western pack stands where, facing which way (src/levels/buildingKinds.ts). */
  buildings: Building[];
  /** The town's trees: which kind stands where (src/levels/treeKinds.ts). */
  trees?: Tree[];
  /** Where feathers lie: one in her beak doubles how high she flies, till she lands (src/sim/feathers.ts). */
  feathers?: Spot[];
  /** The card when every errand's run and every chick's home. */
  end: { title: string; line: string };
  /** This level's own tuning, on top of src/settings.ts: busier traffic, fewer flaps… */
  settings?: DeepPartial<Settings>;
}
