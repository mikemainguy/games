import { describe, expect, it } from "vitest";
import { THEME_SECONDS, themeLoop } from "../src/audio/babylonAudio";

describe("looping the theme", () => {
  it("loops over the music alone, skipping the MP3 padding a browser decoded", () => {
    const chrome = themeLoop(THEME_SECONDS + 2304 / 48000); // Chrome: 1057 samples before, 1247 after
    expect(chrome.start * 48000).toBeCloseTo(1057, 6);
    expect(chrome.end - chrome.start).toBeCloseTo(THEME_SECONDS, 9);
    expect(themeLoop(THEME_SECONDS)).toEqual({ start: 0, end: THEME_SECONDS }); // padding trimmed (Safari)
    expect(themeLoop(30)).toEqual({ start: 0, end: 30 }); // shorter than expected: the whole of it
  });
});
