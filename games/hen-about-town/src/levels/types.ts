import type { Settings } from "../settings";

/** A spot in town, in metres: x runs east, z north. The game works out the ground under it (a sidewalk's curb, say). */
export interface Spot {
  x: number;
  z: number;
}

/** Who can live in town: each kind has its own model (rooster.glb, goose.glb). */
export type CharacterKind = "rooster" | "goose";
/** What Mabel can carry: each has its own shape in the view (items.ts). */
export type ItemKind = "letter" | "seed" | "pie";

export interface Character {
  /** What errands call them by. Not "coop", which is Mabel's home. */
  id: string;
  name: string;
  kind: CharacterKind;
  at: Spot;
  /** Which way they face when she's not near, in degrees: 0 north, 90 east, 180 south (the default), 270 west. */
  facing?: number;
}

export interface Errand {
  item: ItemKind;
  /** Who it's for: a character's id, or "coop" to take it home. */
  to: string;
  /** The errand line reads "Take {item} to {to}, {way}." */
  words: { item: string; to: string; way: string };
  /** What's said when she hands it over (it shows for a while). */
  reply: string;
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
  /** The neighbours: any number of roosters and geese. */
  characters: Character[];
  /** Where each lost chick waits. */
  chicks: Spot[];
  /** The day's deliveries, in order. She starts carrying the first item; each delivery hands her the next. */
  errands: Errand[];
  /** The card when every errand's run and every chick's home. */
  end: { title: string; line: string };
  /** This level's own tuning, on top of src/settings.ts: busier traffic, fewer flaps… */
  settings?: DeepPartial<Settings>;
}
