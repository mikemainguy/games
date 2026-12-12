import type { AlbumItem } from "./album";
import { pbsEmbed, youtubeEmbed } from "./embeds";

/** The slideshow's state: which pictures are open and which one shows. Plain data; main.ts draws it. */
export interface Gallery {
  readonly open: boolean;
  readonly items: readonly AlbumItem[];
  readonly index: number;
  readonly current: AlbumItem | undefined;
  show(items: readonly AlbumItem[], start?: number): void;
  /** Wraps round at either end. */
  next(): void;
  previous(): void;
  go(index: number): void;
  close(): void;
}

export function createGallery(): Gallery {
  let items: readonly AlbumItem[] = [];
  let index = 0;
  let open = false;
  const wrap = (i: number) => (items.length === 0 ? 0 : ((i % items.length) + items.length) % items.length);
  return {
    get open() {
      return open;
    },
    get items() {
      return items;
    },
    get index() {
      return index;
    },
    get current() {
      return open ? items[index] : undefined;
    },
    show(list, start = 0) {
      if (list.length === 0) return;
      items = list;
      index = wrap(start);
      open = true;
    },
    next() {
      index = wrap(index + 1);
    },
    previous() {
      index = wrap(index - 1);
    },
    go(i) {
      index = wrap(i);
    },
    close() {
      open = false;
    },
  };
}

const escape = (text: string) =>
  text.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

/** A full https URL as given; anything else is a file under the game's own address (`base`). */
export const mediaUrl = (src: string, base: string) => (/^https:\/\//.test(src) ? src : base + src.replace(/^\/+/, ""));

/**
 * The slide's markup. Videos never play by themselves and start with their sound off until pressed
 * (preload none, so a phone loads one only when it's opened).
 */
export function slideHtml(item: AlbumItem, base: string): string {
  const src = escape(mediaUrl(item.src, base));
  const embed = item.kind === "youtube" ? youtubeEmbed(item.src) : item.kind === "pbs" ? pbsEmbed(item.src) : undefined;
  const media =
    item.kind === "youtube" || item.kind === "pbs"
      ? embed
        ? `<div class="embed"><iframe src="${escape(embed)}" title="${escape(item.alt)}" allow="encrypted-media; picture-in-picture; fullscreen" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe></div>`
        : `<div class="embed missing">${escape(item.alt)}</div>`
      : item.kind === "video"
        ? `<video src="${src}" controls playsinline muted preload="none"${item.poster ? ` poster="${escape(mediaUrl(item.poster, base))}"` : ""} aria-label="${escape(item.alt)}"></video>`
        : `<img src="${src}" alt="${escape(item.alt)}" />`;
  const meta = [item.date, item.credit].filter((s) => s.trim()).map(escape).join(" · ");
  return `${media}<figcaption><span class="caption">${escape(item.caption)}</span>${meta ? `<span class="meta">${meta}</span>` : ""}</figcaption>`;
}

/** "2 of 5" */
export const counterText = ({ index, items }: Pick<Gallery, "index" | "items">) => (items.length > 1 ? `${index + 1} of ${items.length}` : "");

/** A swipe across the slide: left shows the next picture, right the previous; a short drag is a tap. */
export const swipeStep = (dx: number): -1 | 0 | 1 => (Math.abs(dx) < 40 ? 0 : dx < 0 ? 1 : -1);
