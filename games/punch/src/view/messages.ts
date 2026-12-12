import type { World } from "../sim/world";

export interface Messages {
  /** The message showing now, if any. */
  readonly text: string | undefined;
  show(text: string, ms?: number): void;
  /** Per frame: count down the current message. */
  update(ms: number): void;
  dispose(): void;
}

const SHOW_MS = 2600;

/** What the sim's events mean to the player, for a couple of seconds each. */
export function eventMessages(world: World): Messages {
  let text: string | undefined;
  let left = 0;
  const show = (t: string, ms = SHOW_MS) => {
    text = t;
    left = ms;
  };
  const offs = [
    world.events.on("startled", () => show("Too fast! It hopped away. Tiptoe with Shift.")),
    world.events.on("befriended", ({ friends }) => {
      const left = world.troop.length - friends;
      if (left === 0) return;
      show(friends === 1 ? "A friend! Friends follow you everywhere." : `Another friend! ${left} to go.`);
    }),
  ];
  return {
    get text() {
      return text;
    },
    show,
    update(ms) {
      left -= ms;
      if (left <= 0) text = undefined;
    },
    dispose() {
      for (const off of offs) off();
    },
  };
}
