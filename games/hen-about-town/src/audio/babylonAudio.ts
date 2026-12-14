// Browser-only: Babylon's Web Audio engine behind the EngineAudio interface; what drives it lives in tested modules.
import { type AudioBus, type AudioEngineV2, CreateAudioEngineAsync, type Quaternion, type StaticSound, type StaticSoundBuffer } from "@babylonjs/core";
import type { Assets } from "@g/assets";
import type { EngineAudio, Voice } from "./engineSounds";
import type { Loop, OneShot } from "./engineState";

/** The four engine clips, by their names in assets.manifest.json. */
export const ENGINE_CLIPS: Record<Loop | OneShot, string> = {
  idle: "engine-idle.mp3",
  driving: "engine-driving.mp3",
  accelerate: "engine-accelerate.mp3",
  decelerate: "engine-decelerate.mp3",
};
/** How many vehicles are heard at once. */
export const VOICES = 6;
/** The theme, looped behind everything: the user's own (media/audio/Theme_1.mp3). */
export const THEME = "theme.mp3";
/** The theme's level, under the traffic. */
export const THEME_VOLUME = 0.3;
/** The theme's own length (s): it's made to loop. */
export const THEME_SECONDS = 45;
/**
 * MP3 pads the music with silence at both ends, which some browsers decode (Chrome adds 48 ms: 22.0 ms
 * before, 26.0 ms after, measured against macOS's trimmed decode) and others trim. Looping the padding
 * would leave a gap every 45 s, so the loop runs over the music alone: whatever extra the browser decoded,
 * split in the same proportion. None decoded gives 0 to 45 s.
 */
export function themeLoop(decodedSeconds: number): { start: number; end: number } {
  const extra = Math.max(0, decodedSeconds - THEME_SECONDS);
  const start = extra * (1057 / 2304);
  return { start, end: start + Math.min(THEME_SECONDS, decodedSeconds) };
}

export interface GameAudio extends EngineAudio {
  /** Babylon's audio engine, for poking at from the console with `?debug`. */
  readonly engine: AudioEngineV2;
  /** Starts sound: call from the click or key that starts play (browsers allow audio only after one). */
  unlock(): Promise<void>;
  /** Pauses or resumes everything, with the game. */
  setRunning(running: boolean): void;
}

/**
 * Sound for the game: the traffic's engines and the theme, each only if its files are here (`pnpm assets:pull`).
 * Undefined with neither, or when the browser has no Web Audio.
 */
export async function createGameAudio(assets: Assets): Promise<GameAudio | undefined> {
  const engines = Object.values(ENGINE_CLIPS).every((n) => assets.has(n));
  if (!engines && !assets.has(THEME)) return undefined;
  let engine: AudioEngineV2;
  try {
    engine = await CreateAudioEngineAsync({ disableDefaultUI: true, volume: 0.8, parameterRampDuration: 0.05, listenerEnabled: true, resumeOnInteraction: true });
  } catch {
    return undefined;
  }
  const load = (name: string) => engine.createSoundBufferAsync(assets.url(name)).catch(() => undefined);
  const [buffers, theme] = await Promise.all([engines ? Promise.all(Object.values(ENGINE_CLIPS).map(load)) : [], assets.has(THEME) ? load(THEME) : undefined]);
  const [idle, driving, accelerate, decelerate] = buffers;
  const engineBuffers = idle && driving && accelerate && decelerate ? { idle, driving, accelerate, decelerate } : undefined;
  if (!engineBuffers && !theme) {
    engine.dispose();
    return undefined;
  }
  const voices = engineBuffers ? await Promise.all(Array.from({ length: VOICES }, (_, i) => createVoice(engine, i, engineBuffers))) : [];
  // Not spatial: straight to the speakers, the same wherever Mabel is.
  const span = theme && themeLoop(theme.duration);
  const music = theme && span && (await engine.createSoundAsync("theme", theme, { loop: true, loopStart: span.start, loopEnd: span.end, volume: THEME_VOLUME }));

  let started = false;
  return {
    engine,
    voices,
    lengths: { accelerate: engineBuffers?.accelerate.duration ?? 1, decelerate: engineBuffers?.decelerate.duration ?? 1 },
    listen(x, y, z, facing: Quaternion) {
      engine.listener.position.set(x, y, z);
      engine.listener.rotationQuaternion.copyFrom(facing);
      engine.listener.update();
    },
    async unlock() {
      await engine.unlockAsync();
      if (started) return;
      started = true;
      for (const v of voices) v.start();
      music?.play({ startOffset: span?.start ?? 0 });
    },
    setRunning(running) {
      void (running ? engine.resumeAsync() : engine.pauseAsync());
    },
  };
}

type Buffers = Record<Loop | OneShot, StaticSoundBuffer>;

/** One vehicle's worth of sound: a spatial bus with both loops running into it (silent until mixed in) and the one-shots. */
async function createVoice(engine: AudioEngineV2, i: number, buffers: Buffers): Promise<Voice & { start(): void }> {
  const bus: AudioBus = await engine.createBusAsync(`engine ${i}`, {
    volume: 0,
    spatialEnabled: true,
    spatialAutoUpdate: true,
    spatialDistanceModel: "inverse",
    spatialMinDistance: 4,
    spatialMaxDistance: 60,
    spatialRolloffFactor: 1.4,
  });
  const sound = (clip: Loop | OneShot, loop: boolean) => engine.createSoundAsync(`${clip} ${i}`, buffers[clip], { loop, volume: 0, outBus: bus });
  const loops: Record<Loop, StaticSound> = { idle: await sound("idle", true), driving: await sound("driving", true) };
  const shots: Record<OneShot, StaticSound> = { accelerate: await sound("accelerate", false), decelerate: await sound("decelerate", false) };
  for (const s of Object.values(shots)) s.volume = 1;
  // What each was last set to: reading a value back gives where its ramp has got to, and re-ramping
  // from there every frame would only creep towards the target. Only a noticeable change starts a ramp.
  const targets = new Map<string, number>();
  const set = (key: string, value: number, step: number, apply: (v: number) => void) => {
    if (Math.abs((targets.get(key) ?? Number.NaN) - value) < step) return;
    targets.set(key, value);
    apply(value);
  };
  const hush = () => {
    for (const s of Object.values(shots)) s.stop();
  };
  return {
    start() {
      // Each voice's loops from a different point, so nearby engines don't throb in step.
      for (const s of Object.values(loops)) s.play({ startOffset: Math.random() * s.buffer.duration });
    },
    place(x, y, z) {
      bus.spatial.position.set(x, y, z);
      bus.spatial.update();
    },
    loops(idleVolume, drivingVolume, idleRate, drivingRate) {
      set("idle volume", idleVolume, 0.02, (v) => (loops.idle.volume = v));
      set("driving volume", drivingVolume, 0.02, (v) => (loops.driving.volume = v));
      set("idle rate", idleRate, 0.005, (v) => (loops.idle.playbackRate = v));
      set("driving rate", drivingRate, 0.005, (v) => (loops.driving.playbackRate = v));
    },
    shot(clip, rate) {
      hush();
      shots[clip].playbackRate = rate;
      shots[clip].play();
    },
    hush,
    level(volume) {
      set("level", volume, 0.01, (v) => bus.setVolume(v, { duration: 0.25 }));
    },
  };
}
