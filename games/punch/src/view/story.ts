import type { ChapterIndex } from "../sim/chapters";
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
  approach: { id: "approach", text: "He went closer, slowly. Sometimes slow is brave." },
  grooming: { id: "grooming", text: "Punch reached out, and began to groom." },
  firstFriend: { id: "first-friend", text: "Someone stayed. Punch wasn't alone anymore." },
  anotherFriend: { id: "another-friend", text: "Another one followed." },
  findingPlace: { id: "finding-place", text: "Bit by bit, the grown-ups of the troop accepted him." },
  leftPlush: { id: "left-plush", text: "Sometimes he set Oran-Mama down and walked on without her. But he always went back for her." },
  wholeTroop: { id: "whole-troop", text: "By evening, the whole troop sat with him." },
  lantern: { id: "lantern", text: "Let a lantern go." },
} satisfies Record<string, Moment>;

/**
 * Each chapter of his life opens with these lines (dec-xy9rrg6), from the user's outline: the dates are
 * in the chapter titles. Chapter I is the opening, told before play over the enclosure. The cause of his
 * death stays out of the game, and his death is told, never shown (ver-qeeqjvq).
 */
export const CHAPTER_LINES: Record<ChapterIndex, readonly Moment[]> = {
  0: [
    { id: "born", text: "In a summer heatwave, a baby macaque was born at Ichikawa City Zoo." },
    { id: "named", text: "He was named Punch, after the mangaka Monkey Punch." },
    { id: "bottle", text: "His mother turned him away. The keepers raised him by hand, with a baby bottle." },
    { id: "determined", text: "He was small and fragile, and quietly determined." },
  ],
  1: [
    { id: "monkey-mountain", text: "Punch came to Monkey Mountain, among sixty other Japanese macaques." },
    { id: "turned-away", text: "The troop turned him away. To help him feel safe, the keepers gave him a plush orangutan." },
    { id: "oran-mama", text: "He held it tight. People called it Oran-Mama." },
  ],
  2: [
    { id: "viral", text: "Photos of the little monkey and his plush went around the world: #HangInTherePunch." },
    { id: "millions", text: "Millions saw their own loneliness in him, and their own perseverance." },
    { id: "visitors", text: "Visitors to the zoo doubled. IKEA sent thirty-three more plushies." },
  ],
  3: [
    { id: "strong", text: "His keepers called him mentally strong." },
    { id: "less", text: "He needed Oran-Mama a little less. He ate on his own, and played with the others." },
  ],
  4: [
    { id: "farewell", text: "On December 11, 2026, at sixteen months old, Punch passed away." },
    { id: "laid-to-rest", text: "He was laid to rest with his orangutan." },
    { id: "remembered", text: "People still come with flowers and fruit, for a gentle monkey who held on." },
  ],
};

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

/** Punch's story, for a first visit (dec-xy9rrg6), or free play after it: no chapters, just the memories. */
export type StoryMode = "story" | "free";

export interface Story {
  /** The story's opening (Chapter I) is still being told: the camera looks down over the enclosure. */
  readonly opening: boolean;
  /** Nothing is being told or waiting to be: Punch can act out the next part of his story. */
  readonly quiet: boolean;
  /** The player clicked: the line showing now gives way to the next. */
  advance(): void;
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
export function createStory(world: World, mode: StoryMode = "story"): Story {
  const queue: Moment[] = [];
  const told: string[] = [];
  let current: Moment | undefined;
  let shownMs = 0;
  let groomed = false;
  let lanternAsked = false;
  const opening = new Set(CHAPTER_LINES[0]);
  const story = mode === "story";
  const tell = (m: Moment | undefined) => {
    if (m && !told.includes(m.id) && !queue.includes(m) && current !== m) queue.push(m);
  };
  // Some lines repeat by design (another friend): those are re-told whenever they come up.
  const tellAgain = (m: Moment | undefined) => m && queue.push(m);

  const offs = [world.events.on("remembered", ({ memory }) => tell(MEMORIES[memory]))];
  if (story) {
    for (const m of CHAPTER_LINES[0]) tell(m);
    offs.push(
      world.events.on("approached", ({ first }) => first && tell(MOMENTS.approach)),
      world.events.on("befriended", ({ friends }) => (friends === 1 ? tell : tellAgain)(friendMoment(friends, world.troop.length))),
      world.events.on("leftPlush", () => tell(MOMENTS.leftPlush)),
      world.events.on("won", () => tell(MOMENTS.wholeTroop)),
      world.events.on("chapter", ({ chapter }) => CHAPTER_LINES[chapter].forEach(tell)),
    );
  }
  const next = () => {
    current = queue.shift();
    shownMs = 0;
    if (current) told.push(current.id);
  };

  return {
    get opening() {
      return (current !== undefined && opening.has(current)) || queue.some((m) => opening.has(m));
    },
    get quiet() {
      return current === undefined && queue.length === 0;
    },
    advance() {
      if (current) next();
    },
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
      if (story && !groomed && w.grooming !== undefined) {
        groomed = true;
        tell(MOMENTS.grooming);
      }
      if (!lanternAsked && w.canRelease) {
        lanternAsked = true;
        tell(MOMENTS.lantern);
      }
      shownMs += ms;
      if (current && shownMs < readingMs(current.text)) return;
      next();
    },
    dispose() {
      for (const off of offs) off();
    },
  };
}
