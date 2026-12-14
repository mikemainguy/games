import { describe, expect, it } from "vitest";
import { DECODER_DELAY, loopSpan, readEncoderGap } from "../src/gapless";
import { mp3Head } from "./fixtures";

/** Theme_1.mp3's tag, as Logic wrote it: priming 528 (0x210), padding 1776 (0x6F0), 2,160,000 samples (0x20F580). */
const THEME_1 = "iTunSMPB\0 00000000 00000210 000006F0 000000000020F580 00000000 00000000";

describe("reading the encoder's padding", () => {
  it("reads Apple's iTunSMPB tag and the file's sample rate", () => {
    expect(readEncoderGap(mp3Head(THEME_1))).toEqual({ priming: 528, padding: 1776, length: 2_160_000, sampleRate: 48000 });
    expect(readEncoderGap(mp3Head(THEME_1, 0).buffer as ArrayBuffer)?.sampleRate).toBe(44100); // an ArrayBuffer too
    expect(readEncoderGap(mp3Head(THEME_1, 1, 2))?.sampleRate).toBe(24000); // MPEG 2
    expect(readEncoderGap(mp3Head(THEME_1, 2, 0))?.sampleRate).toBe(8000); // MPEG 2.5
  });

  it("has nothing to say without the tag, a frame, or a length", () => {
    expect(readEncoderGap(mp3Head())).toBeUndefined();
    expect(readEncoderGap(new TextEncoder().encode(THEME_1))).toBeUndefined(); // no MPEG frame
    expect(readEncoderGap(mp3Head(THEME_1, 3))).toBeUndefined(); // reserved rate
    expect(readEncoderGap(mp3Head("iTunSMPB\0 00000000 00000210 000006F0 0000000000000000"))).toBeUndefined();
  });
});

describe("looping over the music alone", () => {
  const gap = { priming: 528, padding: 1776, length: 2_160_000, sampleRate: 48000 };

  it("skips the padding Chrome keeps: Theme_1's music starts 1057 samples in, as measured", () => {
    const span = loopSpan((528 + 1776 + 2_160_000) / 48000, gap);
    expect(span.start * 48000).toBeCloseTo(528 + DECODER_DELAY, 6);
    expect(span.start * 48000).toBeCloseTo(1057, 6);
    expect(span.end - span.start).toBeCloseTo(45, 9);
  });

  it("loops the whole of it when the browser trimmed the padding (Safari), or when there's no tag", () => {
    expect(loopSpan(45, gap)).toEqual({ start: 0, end: 45 });
    expect(loopSpan(45.01, gap)).toEqual({ start: 0, end: 45 }); // some kept, less than all: music from 0
    expect(loopSpan(12.5)).toEqual({ start: 0, end: 12.5 });
  });
});
