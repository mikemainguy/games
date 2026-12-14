/** An MP3's head: an ID3v2 tag (with `comment` inside, if given), then one MPEG-1 Layer III frame header at `rateIndex`. */
export function mp3Head(comment?: string, rateIndex = 1, version = 3): Uint8Array {
  const body = new TextEncoder().encode(comment ? `COMM\0\0\0\0\0\0eng\0${comment}\0` : "TIT2\0\0\0\0\0\0x");
  const size = body.length;
  const id3 = [0x49, 0x44, 0x33, 3, 0, 0, (size >> 21) & 127, (size >> 14) & 127, (size >> 7) & 127, size & 127];
  const frame = [0xff, 0xe2 | (version << 3) | 0x02, 0x90 | (rateIndex << 2), 0x44];
  return new Uint8Array([...id3, ...body, ...frame, ...new Array(32).fill(0)]);
}
