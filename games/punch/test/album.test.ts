import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { createEventBus } from "@g/core";
import { describe, expect, it } from "vitest";
import type { ChapterIndex } from "../src/sim/chapters";
import type { World, WorldEvents } from "../src/sim/world";
import { ALBUM, type AlbumItem, forChapter, forMemory } from "../src/view/album";
import { embedProblem, pbsEmbed, youtubeEmbed, youtubeId } from "../src/view/embeds";
import { counterText, createGallery, mediaUrl, slideHtml, swipeStep } from "../src/view/gallery";
import { PROMPT_MS, createReminisce } from "../src/view/reminisce";
import { overlayFor, isRunning } from "../src/view/screens";

const photo = (caption: string, extra: Partial<AlbumItem> = {}): AlbumItem => ({
  chapter: 0,
  kind: "photo",
  src: "album/a.svg",
  alt: "alt",
  caption,
  date: "2026",
  credit: "Someone",
  ...extra,
});

describe("the album (the file the user edits)", () => {
  it("points only at files that exist (or full https addresses), each with a caption and alt text", () => {
    expect(ALBUM.length).toBeGreaterThan(0);
    for (const item of ALBUM) {
      expect(item.alt.trim()).not.toBe("");
      expect(item.caption.trim()).not.toBe("");
      for (const src of [item.src, item.poster].filter((s): s is string => !!s && !s.startsWith("https://"))) {
        expect(existsSync(fileURLToPath(new URL(`../public/${src}`, import.meta.url))), src).toBe(true);
      }
    }
  });

  it("has placeholder pictures that are valid SVG (a bare & breaks one)", () => {
    for (const item of ALBUM.filter((i) => i.src.endsWith(".svg") && !i.src.startsWith("https://"))) {
      const svg = readFileSync(fileURLToPath(new URL(`../public/${item.src}`, import.meta.url)), "utf8");
      expect(svg, item.src).not.toMatch(/&(?!amp;|lt;|gt;|quot;|apos;|#)/);
    }
  });

  it("has YouTube and PBS links that can actually be played (the message says how to fix one)", () => {
    for (const item of ALBUM) if (item.kind === "youtube" || item.kind === "pbs") expect(embedProblem(item.kind, item.src)).toBeUndefined();
  });

  it("has pictures for every chapter of his life, and offers a memory spot's when it's found", () => {
    for (const chapter of [0, 1, 2, 3, 4] as const) {
      expect(forChapter(chapter).length).toBeGreaterThan(0);
      expect(forChapter(chapter).every((i) => i.chapter === chapter)).toBe(true);
    }
    expect(forMemory("lookout").every((i) => i.memory === "lookout")).toBe(true);
  });
});

describe("the slideshow", () => {
  it("opens on a list, steps round both ways, and closes", () => {
    const g = createGallery();
    g.show([]);
    expect(g.open).toBe(false); // nothing to show: stays shut
    g.show([photo("a"), photo("b"), photo("c")], 1);
    expect([g.open, g.index, g.current?.caption]).toEqual([true, 1, "b"]);
    g.next();
    g.next();
    expect(g.current?.caption).toBe("a"); // wrapped round
    g.previous();
    expect(g.current?.caption).toBe("c");
    g.go(-1);
    expect(g.index).toBe(2);
    expect(counterText(g)).toBe("3 of 3");
    g.close();
    expect(g.current).toBeUndefined();
    expect(counterText({ index: 0, items: [photo("x")] })).toBe("");
  });

  it("draws photos and videos safely: escaped text, videos that never play by themselves", () => {
    const html = slideHtml(photo(`<b>"Punch" & co</b>`, { credit: "" }), "/games/punch/");
    expect(html).toContain('<img src="/games/punch/album/a.svg"');
    expect(html).toContain("&lt;b&gt;&quot;Punch&quot; &amp; co&lt;/b&gt;");
    expect(html).not.toContain("<b>");
    expect(html).toContain('<span class="meta">2026</span>');
    const video = slideHtml(photo("v", { kind: "video", src: "https://example.org/v.mp4", poster: "album/p.svg", date: "", credit: "" }), "/");
    expect(video).toMatch(/<video src="https:\/\/example.org\/v.mp4" controls playsinline muted preload="none" poster="\/album\/p.svg"/);
    expect(video).not.toContain("autoplay");
    expect(video).not.toContain("meta");
    expect(mediaUrl("/album/x.svg", "/games/punch/")).toBe("/games/punch/album/x.svg");
  });

  it("turns a swipe into a step, and a short drag into nothing", () => {
    expect([swipeStep(-120), swipeStep(120), swipeStep(10)]).toEqual([1, -1, 0]);
  });

  it("holds the day still while open, with no pause card", () => {
    const session = { started: true, paused: false, viewing: true, phase: "playing" as const, releasedMs: 0 };
    expect(isRunning(session)).toBe(false);
    expect(overlayFor(session)).toBe("none");
    expect(overlayFor({ ...session, phase: "released", releasedMs: 60_000 })).toBe("memorial");
  });
});

describe("the Remember prompt", () => {
  const fakeWorld = () => {
    const events = createEventBus<WorldEvents>();
    const world = { events, chapter: 0 as ChapterIndex } as unknown as World;
    return { events, world };
  };
  const album = [photo("morning"), photo("place", { memory: "rest" }), photo("friends", { chapter: 2 }), photo("dusk", { chapter: 3 })];

  it("offers a chapter's pictures as the story opens and as each chapter begins, then fades away if left", () => {
    const { events, world } = fakeWorld();
    const r = createReminisce(world, album);
    expect(r.offer.map((i) => i.caption)).toEqual(["morning", "place"]);
    expect(r.opacity).toBe(0);
    r.update(PROMPT_MS / 2);
    expect(r.opacity).toBe(1);
    r.update(PROMPT_MS);
    expect(r.offer).toEqual([]);
    expect(r.opacity).toBe(0);
    events.emit("chapter", { tick: 1, chapter: 2 });
    expect(r.offer.map((i) => i.caption)).toEqual(["friends"]);
    events.emit("chapter", { tick: 2, chapter: 3 });
    expect(r.offer.map((i) => i.caption)).toEqual(["dusk"]);
    r.dispose();
  });

  it("in free play, offers only the memory spots' pictures", () => {
    const { events, world } = fakeWorld();
    const r = createReminisce(world, album, false);
    expect(r.offer).toEqual([]);
    events.emit("chapter", { tick: 1, chapter: 2 });
    expect(r.offer).toEqual([]);
    events.emit("remembered", { tick: 2, memory: "rest" });
    expect(r.offer.map((i) => i.caption)).toEqual(["place"]);
    r.dispose();
  });

  it("offers a memory spot's pictures when Punch finds it, and hands them over once when taken", () => {
    const { events, world } = fakeWorld();
    const r = createReminisce(world, album);
    events.emit("remembered", { tick: 5, memory: "rest" });
    expect(r.label).toBe("Remember this place");
    expect(r.take().map((i) => i.caption)).toEqual(["place"]);
    expect(r.offer).toEqual([]);
    events.emit("remembered", { tick: 6, memory: "lookout" }); // no pictures there: no prompt
    expect(r.offer).toEqual([]);
    r.update(16);
    r.dispose();
  });
});

describe("YouTube and PBS videos", () => {
  it("reads every usual YouTube link, keeping a start time, through the privacy-enhanced player", () => {
    const id = "dQw4w9WgXcQ";
    for (const link of [
      `https://www.youtube.com/watch?v=${id}&list=x`,
      `https://youtu.be/${id}`,
      `https://m.youtube.com/watch?v=${id}`,
      `https://www.youtube.com/shorts/${id}`,
      `https://www.youtube.com/embed/${id}`,
      `https://www.youtube.com/live/${id}?si=abc`,
    ])
      expect(youtubeId(link), link).toBe(id);
    expect(youtubeEmbed(`https://youtu.be/${id}?t=1m30s`)).toBe(`https://www.youtube-nocookie.com/embed/${id}?rel=0&start=90`);
    expect(youtubeEmbed(`https://www.youtube.com/watch?v=${id}&t=45`)).toBe(`https://www.youtube-nocookie.com/embed/${id}?rel=0&start=45`);
    expect(youtubeEmbed(`https://www.youtube.com/watch?v=${id}`)).toBe(`https://www.youtube-nocookie.com/embed/${id}?rel=0`);
    for (const bad of ["not a link", "https://vimeo.com/123", "https://www.youtube.com/watch?v=short", "https://www.youtube.com/@channel"]) expect(youtubeId(bad), bad).toBeUndefined();
  });

  it("takes PBS's embed link or whole snippet, never autoplays, and explains a page address", () => {
    expect(pbsEmbed("https://player.pbs.org/viralplayer/3073426361/")).toBe("https://player.pbs.org/viralplayer/3073426361/");
    expect(pbsEmbed('<iframe class="x" src="//player.pbs.org/widget/partnerplayer/3073426361/?autoplay=true&topbar=false" allowfullscreen></iframe>')).toBe(
      "https://player.pbs.org/widget/partnerplayer/3073426361/?autoplay=false&topbar=false",
    );
    expect(pbsEmbed("http://player.pbs.org/viralplayer/1/")).toBeUndefined();
    expect(pbsEmbed("<iframe></iframe>")).toBeUndefined();
    expect(embedProblem("pbs", "https://www.pbs.org/video/some-story-abc123/")).toMatch(/Share → Embed/);
    expect(embedProblem("pbs", "https://example.org/v")).toMatch(/Not a PBS player link/);
    expect(embedProblem("youtube", "https://vimeo.com/1")).toMatch(/Not a YouTube/);
    expect(embedProblem("youtube", "https://youtu.be/dQw4w9WgXcQ")).toBeUndefined();
  });

  it("draws them as a player that only exists while its slide is open, and never autoplays", () => {
    const yt = slideHtml(photo("v", { kind: "youtube", src: "https://youtu.be/dQw4w9WgXcQ" }), "/");
    expect(yt).toContain('<iframe src="https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?rel=0"');
    expect(yt).toContain('referrerpolicy="strict-origin-when-cross-origin"');
    expect(yt).not.toContain("autoplay=1");
    const pbs = slideHtml(photo("p", { kind: "pbs", src: "https://player.pbs.org/viralplayer/1/" }), "/");
    expect(pbs).toContain('<iframe src="https://player.pbs.org/viralplayer/1/"');
    expect(slideHtml(photo("bad", { kind: "pbs", src: "https://www.pbs.org/video/x/", alt: "A video" }), "/")).toContain('<div class="embed missing">A video</div>');
  });
});
