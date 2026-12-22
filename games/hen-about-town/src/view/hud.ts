import { type ItemSpec, LEVEL } from "../levels";
import type { Chick } from "../sim/chicks";
import { type Errands, ITEMS, available, errandsDone, whereIs } from "../sim/errands";
import { FLAPS, type Stamina } from "../sim/flight";
import { CROSSWALK, MILL_ROAD, type Vec3, distance2 } from "../sim/layout";
import type { Signal } from "../sim/signal";

export const BUMP_LINES = ["Bwaak!", "Feathers everywhere!", "Oof. Nobody saw that.", "Rude!"] as const;
export const CHICK_LINES = { joined: "Peep! A chick joins your line.", home: "Home safe: in you go.", strayed: "Peep! A chick has got out of the yard.", bumped: "Peep! A chick goes tumbling." } as const;

/** Who has it, in words: a character's name, or her coop. */
const whose = (id: string) => (id === "coop" ? "your coop" : (LEVEL.characters.find((c) => c.id === id)?.name ?? id));

/**
 * What an item waiting for her says to do: its level's `find`, else "Fetch it from Barnaby." (whoever has it today:
 * `holder`, as picked from a list) or "Find it."
 */
export const findText = (spec: ItemSpec, holder = typeof spec.from === "string" && spec.from !== "mabel" ? spec.from : undefined) =>
  spec.find ?? (holder ? `Fetch ${spec.name} from ${whose(holder)}.` : `Find ${spec.name}.`);

/**
 * The errand line: what to do now. Carrying, where it goes; else what she dropped; else the nearest item waiting for
 * her (and how many more); and once every item's done, the chicks still to bring home.
 */
export function errandText(e: Readonly<Errands>, chicks: readonly Chick[], feet: Vec3, items: readonly ItemSpec[] = ITEMS): string {
  if (e.held !== undefined) return items[e.held]!.deliver;
  const lying = e.items.findIndex((s) => s.state === "lying");
  if (lying >= 0) return `You dropped ${items[lying]!.name}! Go back for it.`;
  const open = e.items.flatMap((s, i) => (available(e, i, items) ? [{ i, d: distance2(feet, whereIs(s)) }] : [])).sort((a, b) => a.d - b.d);
  if (open.length > 0) return findText(items[open[0]!.i]!, e.items[open[0]!.i]!.holder) + (open.length > 1 ? ` (${open.length - 1} more to find)` : "");
  if (!errandsDone(e)) return "";
  const left = chicks.filter((c) => c.state !== "home").length;
  return left > 0 ? `Bring the ${left === 1 ? "last chick" : `${left} chicks`} home to the coop.` : "";
}

/** Two lines said one after the other, the second's speaker dropped if they're the same: "Barnaby: “…” “…”". */
export function joinLines(first: string, second: string): string {
  const speaker = /^[^:“]+:\s*/.exec(first)?.[0];
  return `${first} ${speaker && second.startsWith(speaker) ? second.slice(speaker.length) : second}`;
}

/** The chicks' line: how many with her, home, and still out there. */
export function chicksText(chicks: readonly Chick[]): string {
  const n = (s: Chick["state"]) => chicks.filter((c) => c.state === s).length;
  const out = n("lost") + n("scattered") + n("rolling");
  return `Chicks: ${n("following")} with you · ${n("home")} home · ${out} to find`;
}

/** Her flaps, as feathers: full ones left, empty ones spent. */
/** Her flaps left, and, with a feather in her beak, that they go twice as high. */
export const flapsText = (s: Readonly<Stamina>, feather = false) => `Flaps ${"●".repeat(s.flaps)}${"○".repeat(FLAPS - s.flaps)}${feather ? " · Feather: twice as high" : ""}`;
export const FEATHER_LINES = {
  taken: "A feather! Your flaps go twice as high, but your beak's full till you land.",
  spent: "The feather slips away on the breeze.",
} as const;

/** At the crosswalk, the signal in words. */
export function crossingText(feet: Vec3, signal: Signal): string {
  const near = feet.x > CROSSWALK.x0 - 3 && feet.x < CROSSWALK.x1 + 3 && feet.z > MILL_ROAD.z0 - 3 && feet.z < MILL_ROAD.z1 + 3;
  if (!near) return "";
  return signal.walk ? "Walk sign: cross now" : "Wait for the walk sign";
}

/** The card at the end of the day. */
export const doneLines = (bumps: number) => [
  LEVEL.end.line,
  bumps === 0 ? "Not a single bump. A model citizen." : `Bumped ${bumps} ${bumps === 1 ? "time" : "times"}, and none the worse for it.`,
];

/** The controls, as the hint at the start. */
export const CONTROLS_HINT = "Left and Right to turn · Up and Down to walk · Space to flap (hold to glide)";
/** The same, once she's being played on a controller. */
export const PAD_HINT = "Left stick to turn and walk · × to flap (hold to glide) · right stick to look round, R3 to recentre";
/** The same, with the on-screen controls (touch.ts). */
export const TOUCH_HINT = "Push the stick up to walk, left or right to turn · hold Flap to glide · drag the town to look round";

/** Which controls the hint names: the pad's once it's been used, else the on-screen ones when they show, else the keys. */
export const controlsHint = (onPad: boolean, touch: boolean) => (onPad ? PAD_HINT : touch ? TOUCH_HINT : CONTROLS_HINT);

/** A line that shows for a while, then fades: the newest wins. */
export function createToasts() {
  let text = "";
  let left = 0;
  return {
    show(line: string, ms = 4000) {
      text = line;
      left = ms;
    },
    update(ms: number) {
      left = Math.max(0, left - ms);
    },
    get text() {
      return left > 0 ? text : "";
    },
    get opacity() {
      return Math.min(1, left / 600);
    },
  };
}
