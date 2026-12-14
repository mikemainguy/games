import { type EncoderGap, loopSpan, readEncoderGap } from "./gapless";

/** The parts of Babylon's AudioEngineV2 music needs (a fake in tests). */
export interface MusicEngine {
  createSoundBufferAsync(source: ArrayBuffer): Promise<{ duration: number }>;
  createSoundAsync(name: string, buffer: never, options: { loop: boolean; loopStart: number; loopEnd: number; volume: number }): Promise<{ play(options?: { startOffset?: number }): void; stop(): void }>;
}

export interface Music {
  /** Where it loops (s), within the decoded track. */
  readonly span: { start: number; end: number };
  /** What the file's tag said, if it had one. */
  readonly gap?: EncoderGap;
  play(): void;
  stop(): void;
}

export interface MusicOptions {
  /** Its level (0–1). Default 0.3: under the game's own sounds. */
  volume?: number;
  /** For tests. */
  fetch?: (url: string) => Promise<{ ok: boolean; arrayBuffer(): Promise<ArrayBuffer> }>;
}

/**
 * A track that loops for as long as it plays, not spatial, with no gap at the loop (see gapless.ts).
 * Undefined if it can't be fetched or decoded: the game plays on without it.
 */
export async function createMusic(engine: MusicEngine, url: string, { volume = 0.3, fetch: get = (u) => fetch(u) }: MusicOptions = {}): Promise<Music | undefined> {
  try {
    const response = await get(url);
    if (!response.ok) return undefined;
    const bytes = await response.arrayBuffer();
    const gap = readEncoderGap(bytes); // before decoding, which may detach the bytes
    const buffer = await engine.createSoundBufferAsync(bytes);
    const span = loopSpan(buffer.duration, gap);
    const sound = await engine.createSoundAsync("music", buffer as never, { loop: true, loopStart: span.start, loopEnd: span.end, volume });
    return { span, gap, play: () => sound.play({ startOffset: span.start }), stop: () => sound.stop() };
  } catch {
    return undefined;
  }
}
