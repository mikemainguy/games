// Browser-only: Babylon's Web Audio engine behind the EngineAudio interface; what drives it lives in tested modules.
import { type AudioBus, type AudioEngineV2, type Quaternion, type StaticSound, type StaticSoundBuffer } from "@babylonjs/core";
import type { Assets } from "@g/assets";
import { createGameSound, createMusic } from "@g/audio";
import { ANGRY_FADE, type CluckAudio } from "./clucks";
import type { EngineAudio, Voice } from "./engineSounds";
import type { Loop, OneShot } from "./engineState";
import { SETTINGS } from "../settings";

/** The four engine clips, by their names in assets.manifest.json. */
export const ENGINE_CLIPS: Record<Loop | OneShot, string> = {
  idle: "engine-idle.mp3",
  driving: "engine-driving.mp3",
  accelerate: "engine-accelerate.mp3",
  decelerate: "engine-decelerate.mp3",
};
/** How many vehicles are heard at once. */
export const VOICES = SETTINGS.audio.voices;
/** The theme, looped behind everything: the user's own (media/audio/Theme_1.mp3). */
export const THEME = "theme.mp3";
/** Her voice (audio/clucks.ts): calm clucking, a phrase at a time, and an angry loop for her tumbles. */
export const CLUCKS = { calm: "cluck-normal.mp3", angry: "cluck-angry.mp3" };
/** Where each phrase of her calm clucking lies in its file (s): [start, length], cut at its quiet moments. */
export const CALM_PHRASES: [number, number][] = [[0.05, 1.8], [2.3, 0.75], [3.1, 1.05], [5.15, 1.85], [7.05, 1.5]];
/** The calm file is a quiet recording, the angry one loud: these even them out, under the theme's 0.3. */
const CLUCK_VOLUME = { calm: SETTINGS.audio.cluckVolume, angry: SETTINGS.audio.angryVolume };

export interface GameAudio extends EngineAudio {
  /** Babylon's audio engine, for poking at from the console with `?debug`. */
  readonly engine: AudioEngineV2;
  /** Her clucking, if its files are here. */
  readonly clucks?: CluckAudio;
  /** Starts sound: call from the click or key that starts play (browsers allow audio only after one). */
  unlock(): Promise<void>;
  /** Pauses or resumes everything, with the game. */
  setRunning(running: boolean): void;
}

/**
 * Sound for the game: the traffic's engines and the theme, on the shared engine (@g/audio), each only if
 * its files are here (`pnpm assets:pull`). Undefined with neither, or when the browser has no Web Audio.
 */
export async function createGameAudio(assets: Assets): Promise<GameAudio | undefined> {
  const engines = Object.values(ENGINE_CLIPS).every((n) => assets.has(n));
  const clucking = Object.values(CLUCKS).every((n) => assets.has(n));
  if (!engines && !assets.has(THEME) && !clucking) return undefined;
  const sound = await createGameSound();
  if (!sound) return undefined;
  const { engine } = sound;
  const load = (name: string) => engine.createSoundBufferAsync(assets.url(name)).catch(() => undefined);
  const [buffers, music, clucks] = await Promise.all([
    engines ? Promise.all(Object.values(ENGINE_CLIPS).map(load)) : [],
    assets.has(THEME) ? createMusic(engine, assets.url(THEME)) : undefined, // not spatial: the same wherever Mabel is
    clucking ? createClucking(engine, load) : undefined, // not spatial either: she's where we hear from
  ]);
  const [idle, driving, accelerate, decelerate] = buffers;
  const engineBuffers = idle && driving && accelerate && decelerate ? { idle, driving, accelerate, decelerate } : undefined;
  if (!engineBuffers && !music && !clucks) {
    engine.dispose();
    return undefined;
  }
  const voices = engineBuffers ? await Promise.all(Array.from({ length: VOICES }, (_, i) => createVoice(engine, i, engineBuffers))) : [];
  sound.whenUnlocked(() => {
    for (const v of voices) v.start();
    music?.play();
  });
  return {
    engine,
    voices,
    clucks,
    lengths: { accelerate: engineBuffers?.accelerate.duration ?? 1, decelerate: engineBuffers?.decelerate.duration ?? 1 },
    listen(x, y, z, facing: Quaternion) {
      engine.listener.position.set(x, y, z);
      engine.listener.rotationQuaternion.copyFrom(facing);
      engine.listener.update();
    },
    unlock: () => sound.unlock(),
    setRunning: (running) => sound.setRunning(running),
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

/** Her two clucking sounds behind CluckAudio: phrases are slices of the calm clip; the angry loop fades in and out. */
async function createClucking(engine: AudioEngineV2, load: (name: string) => Promise<StaticSoundBuffer | undefined>): Promise<CluckAudio | undefined> {
  const [calmBuffer, angryBuffer] = await Promise.all([load(CLUCKS.calm), load(CLUCKS.angry)]);
  if (!calmBuffer || !angryBuffer) return undefined;
  const calm = await engine.createSoundAsync("cluck calm", calmBuffer, { volume: CLUCK_VOLUME.calm });
  const angry = await engine.createSoundAsync("cluck angry", angryBuffer, { loop: true, volume: 0 });
  return {
    phrases: CALM_PHRASES.length,
    phrase(i) {
      const [startOffset, duration] = CALM_PHRASES[i] ?? [0, 1];
      calm.stop();
      calm.play({ startOffset, duration });
    },
    angry(on) {
      calm.stop();
      if (on) {
        // From its first squawk, faded in on the sound's own volume. (A volume passed to play() is the instance's,
        // a second gain under this one: it stayed at 0 and the squawking was silent.)
        angry.stop();
        angry.volume = 0;
        angry.play();
        angry.setVolume(CLUCK_VOLUME.angry, { duration: 0.08 });
      } else {
        angry.setVolume(0, { duration: ANGRY_FADE });
        angry.stop({ waitTime: ANGRY_FADE });
      }
    },
  };
}
