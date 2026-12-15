import { LEVEL } from "../levels";
import type { Chick } from "../sim/chicks";
import type { Errands } from "../sim/errands";
import { FLAPS, type Stamina } from "../sim/flight";
import { CROSSWALK, MILL_ROAD, type Vec3 } from "../sim/layout";
import type { Signal } from "../sim/signal";

/** How each of the day's errands reads (src/levels/): what she carries, who it's for, and the road between. */
export const ERRAND_WORDS = LEVEL.errands.map((e) => e.words);

/** What they say when Mabel hands things over: cosy, a little silly (SPEC.md). */
export const DELIVERY_LINES = LEVEL.errands.map((e) => e.reply);
export const BUMP_LINES = ["Bwaak!", "Feathers everywhere!", "Oof. Nobody saw that.", "Rude!"] as const;
export const CHICK_LINES = { joined: "Peep! A chick joins your line.", home: "Home safe: in you go.", bumped: "Peep! A chick goes tumbling." } as const;

/** The errand line: what to do now. */
export function errandText(e: Readonly<Errands>, chicks: readonly Chick[]): string {
  const words = ERRAND_WORDS[e.index];
  if (words && e.dropped) return `You dropped ${words.item}! Go back for it.`;
  if (words) return `Take ${words.item} to ${words.to}, ${words.way}.`;
  const left = chicks.filter((c) => c.state !== "home").length;
  return left > 0 ? `Bring the ${left === 1 ? "last chick" : `${left} chicks`} home to the coop.` : "";
}

/** The chicks' line: how many with her, home, and still out there. */
export function chicksText(chicks: readonly Chick[]): string {
  const n = (s: Chick["state"]) => chicks.filter((c) => c.state === s).length;
  const out = n("lost") + n("scattered") + n("rolling");
  return `Chicks: ${n("following")} with you · ${n("home")} home · ${out} to find`;
}

/** Her flaps, as feathers: full ones left, empty ones spent. */
export const flapsText = (s: Readonly<Stamina>) => `Flaps ${"●".repeat(s.flaps)}${"○".repeat(FLAPS - s.flaps)}`;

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
