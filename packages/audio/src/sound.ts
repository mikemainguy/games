// Browser-only: Babylon's Web Audio engine; what uses it is tested.
import { type AudioEngineV2, CreateAudioEngineAsync } from "@babylonjs/core";

export interface GameSound {
  readonly engine: AudioEngineV2;
  /**
   * Starts sound: call from the click or key that starts play (browsers allow audio only after one). The first
   * time, it runs what `whenUnlocked` was given (starting loops and music).
   */
  unlock(): Promise<void>;
  /** Runs `start` on the first unlock (at once, if that's been). */
  whenUnlocked(start: () => void): void;
  /** Pauses or resumes all sound with the game; cheap to call every frame. */
  setRunning(running: boolean): void;
}

/**
 * The game's audio engine, or undefined when the browser has none. Its own unmute button is off:
 * games unlock sound from their start button.
 */
export async function createGameSound(options: { volume?: number } = {}): Promise<GameSound | undefined> {
  let engine: AudioEngineV2;
  try {
    engine = await CreateAudioEngineAsync({ disableDefaultUI: true, volume: options.volume ?? 0.8, parameterRampDuration: 0.05, listenerEnabled: true, resumeOnInteraction: true });
  } catch {
    return undefined;
  }
  const starts: (() => void)[] = [];
  let unlocked = false;
  let running: boolean | undefined;
  return {
    engine,
    async unlock() {
      await engine.unlockAsync();
      if (unlocked) return;
      unlocked = true;
      for (const start of starts.splice(0)) start();
    },
    whenUnlocked(start) {
      if (unlocked) start();
      else starts.push(start);
    },
    setRunning(next) {
      if (next === running) return;
      running = next;
      void (next ? engine.resumeAsync() : engine.pauseAsync());
    },
  };
}
