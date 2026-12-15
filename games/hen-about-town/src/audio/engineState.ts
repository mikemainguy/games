/**
 * One engine's sound, from its speed: an idle loop when stopped, a driving loop when moving, and a one-shot
 * (accelerate or decelerate) to carry it from one to the other. Pure: the audio layer plays what this says.
 */
import { SETTINGS } from "../settings";

export type Loop = "idle" | "driving";
export type OneShot = "accelerate" | "decelerate";

/** How long each one-shot runs (s): set from the decoded clips, these are the files' own lengths. */
export interface OneShotLengths {
  accelerate: number;
  decelerate: number;
}
export const DEFAULT_LENGTHS: OneShotLengths = { accelerate: 2.12, decelerate: 0.77 };

/** Moving above this (m/s) from a stop, it pulls away; below `STOP_BELOW` it has stopped. The gap keeps a queue's crawl from flickering. */
export const MOVE_ABOVE = SETTINGS.audio.moveAbove;
export const STOP_BELOW = SETTINGS.audio.stopBelow;

export interface EngineState {
  moving: boolean;
  /** The one-shot playing, and how far through it (0–1). */
  shot?: { clip: OneShot; at: number };
}

/** A vehicle that appears already moving (as traffic spawns at the limit) starts on its driving loop, with no one-shot. */
export const startEngine = (speed: number): EngineState => ({ moving: speed > MOVE_ABOVE });

/** One frame: returns the one-shot to start now, if the engine just pulled away or came to a stop. */
export function stepEngine(e: EngineState, speed: number, seconds: number, lengths: OneShotLengths = DEFAULT_LENGTHS): OneShot | undefined {
  if (e.shot) {
    e.shot.at += seconds / lengths[e.shot.clip];
    if (e.shot.at >= 1) e.shot = undefined;
  }
  const moving = e.moving ? speed >= STOP_BELOW : speed > MOVE_ABOVE;
  if (moving === e.moving) return undefined;
  e.moving = moving;
  const clip: OneShot = moving ? "accelerate" : "decelerate";
  e.shot = { clip, at: 0 };
  return clip;
}

const smooth = (from: number, to: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - from) / (to - from)));
  return t * t * (3 - 2 * t);
};

/**
 * How loud each loop is (0–1) under the one-shot: pulling away, idle drops out as the rev starts and the
 * driving loop comes in over its last part, where the rev settles to the driving note; stopping is the reverse.
 */
export function loopMix(e: EngineState): Record<Loop, number> {
  const shot = e.shot;
  if (!shot) return e.moving ? { idle: 0, driving: 1 } : { idle: 1, driving: 0 };
  if (shot.clip === "accelerate") return { idle: 1 - smooth(0, 0.2, shot.at), driving: smooth(0.7, 1, shot.at) };
  return { idle: smooth(0.5, 1, shot.at), driving: 1 - smooth(0, 0.3, shot.at) };
}

/** The driving loop's playback rate: the engine note rises with speed, from 0.85 crawling to 1.15 at the vehicle's top speed. */
export const drivingRate = (speed: number, top: number) => 0.85 + 0.3 * Math.min(1, Math.max(0, speed / Math.max(top, 0.01)));
