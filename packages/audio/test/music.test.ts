import { describe, expect, it, vi } from "vitest";
import { type MusicEngine, createMusic } from "../src/music";
import { mp3Head } from "./fixtures";

const THEME_2 = "iTunSMPB\0 00000000 00000210 00000780 00000000006180F0 00000000"; // priming 528, padding 1920, 6,390,000 samples

/** An engine that "decodes" to `decoded` seconds and records what the music asked of it. */
function fakeEngine(decoded: number) {
  const calls = { options: undefined as unknown, played: [] as (number | undefined)[], stopped: 0, decodedBytes: 0 };
  const engine: MusicEngine = {
    createSoundBufferAsync: async (bytes) => {
      calls.decodedBytes = bytes.byteLength;
      return { duration: decoded };
    },
    createSoundAsync: async (_name, _buffer, options) => {
      calls.options = options;
      return { play: (o) => void calls.played.push(o?.startOffset), stop: () => void calls.stopped++ };
    },
  };
  return { engine, calls };
}
const serve = (bytes: Uint8Array, ok = true) => async () => ({ ok, arrayBuffer: async () => bytes.slice().buffer });

describe("background music", () => {
  it("loops a tagged track over its music alone, starting at the music", async () => {
    const decoded = (528 + 1920 + 6_390_000) / 48000; // as Chrome decodes Theme-2
    const { engine, calls } = fakeEngine(decoded);
    const head = mp3Head(THEME_2);
    const music = await createMusic(engine, "/assets/theme.mp3", { volume: 0.25, fetch: serve(head) });
    expect(music?.gap).toEqual({ priming: 528, padding: 1920, length: 6_390_000, sampleRate: 48000 });
    expect(music!.span.end - music!.span.start).toBeCloseTo(133.125, 9);
    expect(calls.decodedBytes).toBe(head.byteLength);
    expect(calls.options).toEqual({ loop: true, loopStart: music!.span.start, loopEnd: music!.span.end, volume: 0.25 });
    music!.play();
    music!.stop();
    expect(calls.played).toEqual([music!.span.start]);
    expect(calls.stopped).toBe(1);
  });

  it("is quietly absent when the file can't be had or decoded, so the game plays on", async () => {
    expect(await createMusic(fakeEngine(1).engine, "/x.mp3", { fetch: serve(mp3Head(), false) })).toBeUndefined();
    const broken: MusicEngine = { ...fakeEngine(1).engine, createSoundBufferAsync: () => Promise.reject(new Error("can't decode")) };
    expect(await createMusic(broken, "/x.mp3", { fetch: serve(mp3Head()) })).toBeUndefined();
  });

  it("plays an untagged track whole, at 0.3 by default", async () => {
    const { engine, calls } = fakeEngine(20);
    const music = await createMusic(engine, "/x.mp3", { fetch: serve(mp3Head()) });
    expect(music?.span).toEqual({ start: 0, end: 20 });
    expect(calls.options).toMatchObject({ volume: 0.3 });
  });

  it("fetches with the browser's fetch unless given one", async () => {
    const get = vi.fn(serve(mp3Head()));
    vi.stubGlobal("fetch", get);
    try {
      expect(await createMusic(fakeEngine(3).engine, "/assets/theme.mp3")).toBeDefined();
      expect(get).toHaveBeenCalledWith("/assets/theme.mp3");
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
