/**
 * MP3 can't hold an exact length: the encoder pads the music with silence at both ends, and a loop that
 * plays the padding has a gap. Apple's encoder (Logic, iTunes) records the padding in an `iTunSMPB` tag;
 * this reads it, and works out where the music lies in what the browser decoded.
 */

/** The encoder's padding around the music, in samples at the file's rate. */
export interface EncoderGap {
  priming: number;
  padding: number;
  /** The music's own length. */
  length: number;
  /** The file's sample rate (Hz), from its first MPEG frame. */
  sampleRate: number;
}

/**
 * Chrome's MP3 decoder (FFmpeg's) keeps the padding and delays the output 529 samples more, so the music
 * starts at priming + 529. Measured: Theme_1.mp3 (priming 528, padding 1776) decodes to exactly
 * priming + padding + length samples, the music at 1057.
 */
export const DECODER_DELAY = 529;

const RATES = [[11025, 12000, 8000], [22050, 24000, 16000], [44100, 48000, 32000]];

/** The sample rate in the first MPEG audio frame after any ID3v2 tag. */
function mpegRate(b: Uint8Array): number | undefined {
  let i = 0;
  if (b[0] === 0x49 && b[1] === 0x44 && b[2] === 0x33) i = 10 + ((b[6]! << 21) | (b[7]! << 14) | (b[8]! << 7) | b[9]!);
  for (; i + 3 < b.length; i++) {
    if (b[i] !== 0xff || (b[i + 1]! & 0xe0) !== 0xe0) continue;
    const version = (b[i + 1]! >> 3) & 3; // 3: MPEG 1, 2: MPEG 2, 0: MPEG 2.5
    const index = (b[i + 2]! >> 2) & 3;
    const row = version === 3 ? 2 : version === 2 ? 1 : version === 0 ? 0 : -1;
    if (row >= 0 && index < 3) return RATES[row]![index];
  }
  return undefined;
}

/** The `iTunSMPB` gap from an MP3's bytes, if it has one (its tag sits near the start). */
export function readEncoderGap(bytes: ArrayBuffer | Uint8Array): EncoderGap | undefined {
  const b = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  const head = new TextDecoder("latin1").decode(b.subarray(0, 64 * 1024));
  const tag = /iTunSMPB[\s\S]{0,40}?((?: [0-9A-Fa-f]{8,16}){4,})/.exec(head);
  const sampleRate = mpegRate(b);
  if (!tag || !sampleRate) return undefined;
  const [, priming, padding, length] = tag[1]!.trim().split(/\s+/).map((h) => parseInt(h, 16));
  if (!length || priming === undefined || padding === undefined) return undefined;
  return { priming, padding, length, sampleRate };
}

/**
 * Where to loop (s) in what the browser decoded, `decoded` seconds long: over the music alone. A browser
 * that trims the padding (Safari) loops the whole of it; one that keeps it (Chrome) skips it. Without a
 * tag, the whole of it.
 */
export function loopSpan(decoded: number, gap?: EncoderGap): { start: number; end: number } {
  if (!gap) return { start: 0, end: decoded };
  const music = gap.length / gap.sampleRate;
  const kept = decoded - music;
  const tolerance = 1 / gap.sampleRate;
  if (kept < (gap.priming + gap.padding) / gap.sampleRate - tolerance) return { start: 0, end: Math.min(decoded, music) };
  const start = Math.min(kept, (gap.priming + DECODER_DELAY) / gap.sampleRate);
  return { start, end: start + music };
}
