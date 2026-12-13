import type { ChapterIndex } from "../sim/chapters";
import type { MemoryId } from "../sim/layout";

/**
 * Punch's album: the photos and videos people can look back on at each stage of his life.
 * THIS IS THE FILE TO EDIT. Keep the entries in the order things happened: that order is the history.
 *
 * - `kind` and `src`:
 *   - "photo" or "video": a file under games/punch/public/album/ (served as album/<name>), or a full
 *     https:// address of the image or video file itself (.jpg, .png, .webp, .mp4…). A video can have
 *     a `poster` (a still shown before it plays).
 *   - "youtube": any normal YouTube link (watch?v=…, youtu.be/…, shorts/…); a ?t= start time is kept.
 *   - "pbs": from the PBS video page's Share → Embed, the player link (https://player.pbs.org/…)
 *     or the whole <iframe …> snippet. The page's own address won't work: it doesn't carry the player's id.
 *   The tests say which entry is wrong if a link can't be used.
 * - `chapter`: 0 = I A Difficult Beginning (born, the bottle), 1 = II Oran-Mama (Monkey Mountain, alone),
 *   2 = III The World Watching (#HangInTherePunch), 3 = IV Growing Up (friends, the troop), 4 = V Farewell.
 * - `memory` (optional): also offer it when Punch finds that memory spot (rest, watched, climb, edge, lookout).
 * - `credit`: who took it, and that we may use it. The repo is public: only add what we have permission for.
 *
 * Everything below is a placeholder until the real photos and videos arrive.
 */
export interface AlbumItem {
  chapter: ChapterIndex;
  kind: "photo" | "video" | "youtube" | "pbs";
  src: string;
  poster?: string;
  /** Describes the picture (or what the video shows) for people who can't see it. */
  alt: string;
  caption: string;
  /** When it was taken, as you'd like it shown ("February 2026"). */
  date: string;
  credit: string;
  memory?: MemoryId;
}

export const ALBUM: readonly AlbumItem[] = [
  { chapter: 0, kind: "photo", src: "album/placeholder-1a.svg", alt: "Placeholder", caption: "Hand-raised by his keepers, with a baby bottle.", date: "2025", credit: "Placeholder" },
  { chapter: 1, kind: "photo", src: "album/placeholder-1b.svg", alt: "Placeholder", caption: "Punch and Oran-Mama.", date: "January 2026", credit: "Placeholder", memory: "rest" },
  { chapter: 1, kind: "photo", src: "album/placeholder-2a.svg", alt: "Placeholder", caption: "The mountain, so tall when he was small.", date: "January 2026", credit: "Placeholder", memory: "climb" },
  { chapter: 2, kind: "photo", src: "album/placeholder-2b.svg", alt: "Placeholder", caption: "#HangInTherePunch.", date: "February 2026", credit: "Placeholder", memory: "watched" },
  { chapter: 3, kind: "photo", src: "album/placeholder-3a.svg", alt: "Placeholder", caption: "A friend who stayed.", date: "Spring 2026", credit: "Placeholder", memory: "edge" },
  { chapter: 3, kind: "photo", src: "album/placeholder-3b.svg", alt: "Placeholder", caption: "His place in the troop.", date: "Spring 2026", credit: "Placeholder", memory: "lookout" },
  { chapter: 4, kind: "photo", src: "album/placeholder-4a.svg", alt: "Placeholder", caption: "Flowers and fruit, from the people who loved him.", date: "December 2026", credit: "Placeholder" },
  { chapter: 4, kind: "photo", src: "album/placeholder-5a.svg", alt: "Placeholder", caption: "For Punch.", date: "", credit: "Placeholder" },
];

/** The pictures offered when a chapter begins: all of that chapter's, in album order. */
export const forChapter = (chapter: ChapterIndex, album = ALBUM) => album.filter((i) => i.chapter === chapter);

/** The pictures offered when Punch finds a memory spot. */
export const forMemory = (memory: MemoryId, album = ALBUM) => album.filter((i) => i.memory === memory);
