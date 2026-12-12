import type { MemoryId } from "../sim/layout";
import type { World } from "../sim/world";

/**
 * Punch's story as data (dec-w4t8p29): each moment is a line of gentle, third-person narration,
 * shown when the journey reaches it. A moment may later carry media (an image or a short video,
 * through @g/assets from R2, with its source and licence recorded): fill in `media`, and the view
 * shows it with the line. Words are a gentle telling, not new facts (dec-2wc4h9x).
 */
export interface StoryMedia {
  /** The asset's name in games/punch/assets.manifest.json. */
  asset: string;
  kind: "image" | "video";
  /** Alt text for an image, or a caption for a video. */
  caption: string;
}

export interface Moment {
  id: string;
  text: string;
  media?: StoryMedia;
}

export const MOMENTS = {
  waking: { id: "waking", text: "Morning in the enclosure. Punch woke with his plush held close." },
  watching: { id: "watching", text: "The others were busy with their own day. Punch watched them from a distance." },
  approach: { id: "approach", text: "He went closer, slowly. Sometimes slow is brave." },
  grooming: { id: "grooming", text: "Punch reached out, and began to groom." },
  firstFriend: { id: "first-friend", text: "Someone stayed. Punch wasn't walking alone anymore." },
  anotherFriend: { id: "another-friend", text: "Another one followed." },
  findingPlace: { id: "finding-place", text: "Bit by bit, he found his place." },
  wholeTroop: { id: "whole-troop", text: "By evening, the whole troop sat with him." },
  lantern: { id: "lantern", text: "Let a lantern go." },
} satisfies Record<string, Moment>;

/** The quiet places Punch can find, one line each (the sim's layout places them). */
export const MEMORIES: Record<MemoryId, Moment> = {
  lookout: { id: "memory-lookout", text: "From up here, he could watch everyone at once." },
  rest: { id: "memory-rest", text: "A quiet corner. A good place to hold the plush and rest." },
  climb: { id: "memory-climb", text: "The climb looked so tall when he was small." },
  edge: { id: "memory-edge", text: "He'd wait at the edge, until someone made room." },
  watched: { id: "memory-watched", text: "People all over the world watched him grow braver." },
};

/** Which line a new friend brings: the first is special, the last before the whole troop says he's found his place. */
export function friendMoment(friends: number, troopSize: number): Moment | undefined {
  if (friends >= troopSize) return undefined; // the whole troop has its own moment
  if (friends === 1) return MOMENTS.firstFriend;
  return friends === troopSize - 1 ? MOMENTS.findingPlace : MOMENTS.anotherFriend;
}

/** How long a line stays: long enough to read slowly. */
export const readingMs = (text: string) => 3200 + text.length * 45;

export interface Story {
  /** The moment showing now, if any. */
  readonly current: Moment | undefined;
  /** 0–1: fades the line in and out. */
  readonly opacity: number;
  /** Every moment shown so far, in order. */
  readonly told: readonly string[];
  /** Per frame, with `ms` of real time: triggers moments that depend on state, and moves the queue on. */
  update(world: World, ms: number): void;
  dispose(): void;
}

/** Listens to the journey and tells it, one line at a time; nothing is skipped, and nothing repeats. */
export function createStory(world: World): Story {
  const queue: Moment[] = [];
  const told: string[] = [];
  let current: Moment | undefined;
  let shownMs = 0;
  let groomed = false;
  let lanternAsked = false;
  const tell = (m: Moment | undefined) => {
    if (m && !told.includes(m.id) && !queue.includes(m) && current !== m) queue.push(m);
  };
  // Some lines repeat by design (another friend): those are re-told whenever they come up.
  const tellAgain = (m: Moment | undefined) => m && queue.push(m);

  tell(MOMENTS.waking);
  const offs = [
    world.events.on("started", () => tell(MOMENTS.watching)),
    world.events.on("approached", ({ first }) => first && tell(MOMENTS.approach)),
    world.events.on("befriended", ({ friends }) => (friends === 1 ? tell : tellAgain)(friendMoment(friends, world.troop.length))),
    world.events.on("remembered", ({ memory }) => tell(MEMORIES[memory])),
    world.events.on("won", () => tell(MOMENTS.wholeTroop)),
  ];

  return {
    get current() {
      return current;
    },
    get opacity() {
      if (!current) return 0;
      const total = readingMs(current.text);
      return Math.min(1, shownMs / 500, (total - shownMs) / 700);
    },
    told,
    update(w, ms) {
      if (!groomed && w.grooming !== undefined) {
        groomed = true;
        tell(MOMENTS.grooming);
      }
      if (!lanternAsked && w.canRelease) {
        lanternAsked = true;
        tell(MOMENTS.lantern);
      }
      shownMs += ms;
      if (current && shownMs < readingMs(current.text)) return;
      current = queue.shift();
      shownMs = 0;
      if (current) told.push(current.id);
    },
    dispose() {
      for (const off of offs) off();
    },
  };
}
