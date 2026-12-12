import type { World } from "../sim/world";
import { ALBUM, type AlbumItem, forChapter, forMemory } from "./album";

/** The prompt shows this long (real time, waiting through a pause) and then fades: easy to ignore. */
export const PROMPT_MS = 12_000;
const FADE_MS = 800;

export interface Reminisce {
  /** The pictures on offer now, if the prompt is showing. */
  readonly offer: readonly AlbumItem[];
  readonly label: string;
  readonly opacity: number;
  /** Per frame, with real `ms` (0 while paused or while the slideshow is open). */
  update(ms: number): void;
  /** The player opened the offer: the prompt goes away. */
  take(): readonly AlbumItem[];
  dispose(): void;
}

/**
 * The "Remember" prompt: when a chapter begins or Punch finds a
 * memory spot that has pictures, it offers them. The newest offer replaces an older one; nothing is
 * lost, since the whole album is there at the end.
 */
export function createReminisce(world: World, album: readonly AlbumItem[] = ALBUM): Reminisce {
  let offer: readonly AlbumItem[] = [];
  let label = "";
  let ms = 0;
  const make = (items: readonly AlbumItem[], text: string) => {
    if (items.length === 0) return;
    offer = items;
    label = text;
    ms = 0;
  };
  const offs = [
    world.events.on("started", () => make(forChapter(world.chapter, album), "Remember")),
    world.events.on("chapter", ({ chapter }) => make(forChapter(chapter, album), "Remember")),
    world.events.on("remembered", ({ memory }) => make(forMemory(memory, album), "Remember this place")),
  ];
  return {
    get offer() {
      return offer;
    },
    get label() {
      return label;
    },
    get opacity() {
      if (offer.length === 0) return 0;
      return Math.max(0, Math.min(1, ms / FADE_MS, (PROMPT_MS - ms) / FADE_MS));
    },
    update(step) {
      if (offer.length === 0) return;
      ms += step;
      if (ms >= PROMPT_MS) offer = [];
    },
    take() {
      const taken = offer;
      offer = [];
      return taken;
    },
    dispose() {
      for (const off of offs) off();
    },
  };
}
