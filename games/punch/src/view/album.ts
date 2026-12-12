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
 * - `chapter`: 0 = I First Light & Anchor, 1 = II Friction & Crossing, 2 = III Quiet Resilience,
 *   3 = IV The Earthly Threshold, 4 = V The Unknowable Horizon.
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
  { chapter: 0, kind: "photo", src: "album/placeholder-1a.svg", alt: "Placeholder", caption: "A first photo of Punch with his plush.", date: "2025", credit: "Placeholder", memory: "rest" },
  { chapter: 0, kind: "photo", src: "album/placeholder-1b.svg", alt: "Placeholder", caption: "The world starts to notice him.", date: "2026", credit: "Placeholder", memory: "watched" },
  { chapter: 1, kind: "photo", src: "album/placeholder-2a.svg", alt: "Placeholder", caption: "Meeting the troop.", date: "2026", credit: "Placeholder", memory: "climb" },
  { chapter: 1, kind: "photo", src: "album/placeholder-2b.svg", alt: "Placeholder", caption: "Hard days, and trying again.", date: "2026", credit: "Placeholder", memory: "edge" },
  { chapter: 2, kind: "photo", src: "album/placeholder-3a.svg", alt: "Placeholder", caption: "A friend who stayed.", date: "2026", credit: "Placeholder" },
  { chapter: 2, kind: "photo", src: "album/placeholder-3b.svg", alt: "Placeholder", caption: "His place in the troop.", date: "2026", credit: "Placeholder", memory: "lookout" },
  { chapter: 3, kind: "photo", src: "album/placeholder-4a.svg", alt: "Placeholder", caption: "Evening.", date: "December 2026", credit: "Placeholder" },
  { chapter: 4, kind: "photo", src: "album/placeholder-5a.svg", alt: "Placeholder", caption: "For Punch.", date: "", credit: "Placeholder" },
];

/**
 * Whether a chapter's start offers its pictures with the "Remember" prompt. Chapter IV is off for now
 * (dec-avbyc67: the threshold stays symbolic); its pictures are still in the album at the end.
 */
export const PROMPT_AT_CHAPTER: Record<ChapterIndex, boolean> = { 0: true, 1: true, 2: true, 3: false, 4: true };

/** The pictures offered when a chapter begins: all of that chapter's, in album order. */
export const forChapter = (chapter: ChapterIndex, album = ALBUM) => (PROMPT_AT_CHAPTER[chapter] ? album.filter((i) => i.chapter === chapter) : []);

/** The pictures offered when Punch finds a memory spot. */
export const forMemory = (memory: MemoryId, album = ALBUM) => album.filter((i) => i.memory === memory);
