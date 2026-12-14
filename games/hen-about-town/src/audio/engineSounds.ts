import type { Quaternion } from "@babylonjs/core";
import { KINDS, type Kind, LANES, type Lane, type Vehicle, xOf } from "../sim/traffic";
import { type EngineState, type OneShot, type OneShotLengths, drivingRate, loopMix, startEngine, stepEngine } from "./engineState";
import { assignVoices } from "./voices";

/** One spatial voice: an emitter with an idle and a driving loop always running, and one-shots on top. The audio backend implements it. */
export interface Voice {
  /** Where it sounds from, in world space. */
  place(x: number, y: number, z: number): void;
  /** Each loop's volume (0–1) and playback rate. */
  loops(idle: number, driving: number, idleRate: number, drivingRate: number): void;
  /** Starts a one-shot at this playback rate, cutting any it was playing. */
  shot(clip: OneShot, rate: number): void;
  /** Cuts its one-shot: the voice is moving to another vehicle. */
  hush(): void;
  /** Its overall volume (0–1); the backend ramps it, so a voice coming or going fades rather than clicks. */
  level(volume: number): void;
}

/** What the engine sounds play through: a few voices and a listener. */
export interface EngineAudio {
  readonly voices: readonly Voice[];
  /** The one-shots' lengths at normal rate (s), from the decoded clips. */
  readonly lengths: OneShotLengths;
  /** Moves the listener: where it hears from, and which way it faces. */
  listen(x: number, y: number, z: number, facing: Quaternion): void;
}

/** Each kind's engine: its pitch (playback rate) and loudness. Bigger engines are lower and louder; the tractor lowest. */
export const KIND_SOUND: Record<Kind, { rate: number; volume: number }> = {
  car: { rate: 1, volume: 0.55 },
  truck: { rate: 0.78, volume: 0.9 },
  tractor: { rate: 0.62, volume: 0.8 },
};
/** How far a vehicle is heard (m): beyond it, it gets no voice. */
export const EARSHOT = 45;
/** How high the engine sits (m). */
export const ENGINE_HEIGHT = 0.7;

/** A vehicle's own small pitch offset (±6%), from its id: a queue of cars shouldn't sound like one engine. */
export const ownPitch = (id: number) => 1 + (((id * 0.618034) % 1) - 0.5) * 0.12;

export interface EngineSounds {
  /** Per frame: `seconds` since the last (0 while paused); `ear` where Mabel hears from; `facing` the camera's rotation. */
  update(vehicles: readonly Vehicle[], ear: { x: number; y: number; z: number }, facing: Quaternion, seconds: number): void;
}

export function createEngineSounds(audio: EngineAudio, lanes: Lane[] = LANES): EngineSounds {
  const engines = new Map<number, EngineState>();
  let heard: (number | undefined)[] = audio.voices.map(() => undefined);
  const lengthsFor = (rate: number): OneShotLengths => ({ accelerate: audio.lengths.accelerate / rate, decelerate: audio.lengths.decelerate / rate });
  const rateOf = (v: Vehicle) => KIND_SOUND[v.kind].rate * ownPitch(v.id);

  return {
    update(vehicles, ear, facing, seconds) {
      audio.listen(ear.x, ear.y, ear.z, facing);
      const byId = new Map(vehicles.map((v) => [v.id, v]));
      for (const id of engines.keys()) if (!byId.has(id)) engines.delete(id);
      const shots = new Map<number, OneShot>();
      for (const v of vehicles) {
        const engine = engines.get(v.id);
        if (!engine) {
          engines.set(v.id, startEngine(v.v));
          continue;
        }
        const shot = stepEngine(engine, v.v, seconds, lengthsFor(rateOf(v)));
        if (shot) shots.set(v.id, shot);
      }

      const at = (v: Vehicle) => ({ x: xOf(v, lanes), z: lanes[v.lane]!.z });
      const candidates = vehicles.map((v) => {
        const { x, z } = at(v);
        return { key: v.id, d2: (x - ear.x) ** 2 + (z - ear.z) ** 2 };
      });
      const next = assignVoices(heard, candidates, EARSHOT);
      audio.voices.forEach((voice, i) => {
        const id = next[i];
        if (heard[i] !== undefined && id !== heard[i]) voice.hush();
        const v = id === undefined ? undefined : byId.get(id);
        if (!v) {
          voice.level(0);
          return;
        }
        const { x, z } = at(v);
        const rate = rateOf(v);
        const engine = engines.get(v.id)!;
        const mix = loopMix(engine);
        voice.place(x, ENGINE_HEIGHT, z);
        voice.loops(mix.idle, mix.driving, rate, rate * drivingRate(v.v, lanes[v.lane]!.limit * KINDS[v.kind].speed));
        const shot = shots.get(v.id);
        if (shot) voice.shot(shot, rate);
        voice.level(KIND_SOUND[v.kind].volume);
      });
      heard = next;
    },
  };
}

