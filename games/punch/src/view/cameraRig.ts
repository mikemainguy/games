import { ArcRotateCamera, type Scene, type TransformNode, Vector3 } from "@babylonjs/core";
import { follow, wrapAngle } from "./pose";

/** Where the camera starts: behind Punch, looking over towards the mountain. */
export const CAMERA_BETA = 0.88;
export const CAMERA_RADIUS = 9;

/** The game's camera: it orbits the node that follows Punch, the player turns and zooms it, and the arrows walk him instead. */
export function createFollowCamera(scene: Scene, focus: TransformNode, canvas?: HTMLCanvasElement): ArcRotateCamera {
  const camera = new ArcRotateCamera("camera", -Math.PI / 2, CAMERA_BETA, CAMERA_RADIUS, Vector3.Zero(), scene);
  camera.lockedTarget = focus;
  camera.minZ = 0.1;
  Object.assign(camera, { lowerRadiusLimit: 5, upperRadiusLimit: 22, lowerBetaLimit: 0.35, upperBetaLimit: 1.42, panningSensibility: 0 });
  camera.inputs.removeByType("ArcRotateCameraKeyboardMoveInput"); // the arrows walk Punch; they don't turn the camera
  if (canvas) camera.attachControl(canvas, true);
  return camera;
}

export interface CameraAngles {
  alpha: number;
  beta: number;
}

/** A passing nudge away from the player's angles, e.g. to see over the pit wall: it gets the angles wanted, returns the ones to show. */
export type Nudge = (wanted: CameraAngles) => CameraAngles;

/** How high the story's opening (Chapter I) looks down over the enclosure (the camera's beta). */
export const OVERLOOK_BETA = 0.5;

/** The story's opening looks down over the enclosure; `amount` (0–1) lets it settle gently back to the player's angle as play begins. */
export const overlook =
  (amount: number): Nudge =>
  ({ alpha, beta }) => ({ alpha, beta: beta + (OVERLOOK_BETA - beta) * amount });

/** Nudges one after another (any may be missing): each gets the angles the one before it gave. */
export const chain =
  (...nudges: (Nudge | undefined)[]): Nudge =>
  (wanted) =>
    nudges.reduce((angles, nudge) => (nudge ? nudge(angles) : angles), wanted);

/** How quickly the camera eases to where it should be, after a nudge or as it follows Punch round (ms). */
const EASE_MS = 160;

export interface CameraRig {
  /** The player's horizontal angle: the camera's alpha, or with `follow`, its offset from behind Punch. */
  readonly yaw: number;
  /** The player's vertical angle (the camera's beta). */
  readonly pitch: number;
  /** Set by whoever needs the view nudged for a moment; the player's angles stay as they are. */
  nudge: Nudge | undefined;
  /** A new day looks in from `alpha`: the camera keeps the player's height, zoom, and turn away from the day's first look. */
  reset(alpha: number): void;
  /** Per frame: takes any drag since the last frame as the player's, then eases to their angles, nudged. `follow`: behind Punch (turn keys). */
  frame(ms: number, follow?: number): void;
  /** For a frame the rig doesn't drive (the ending's slow orbit): the camera's moves aren't the player's. */
  release(): void;
}

/**
 * The camera's angles belong to the player: a drag sticks, through a new day and through anything the
 * game does for a moment (seeing over a wall, following Punch with the turn keys), which only offsets them.
 */
export function createCameraRig(camera: ArcRotateCamera): CameraRig {
  let base = camera.alpha; // the day's first look
  let yaw = camera.alpha;
  let pitch = camera.beta;
  let radius = camera.radius;
  let shown = { alpha: camera.alpha, beta: camera.beta };
  let driven = true;
  let following = false;
  const rig: CameraRig = {
    get yaw() {
      return yaw;
    },
    get pitch() {
      return pitch;
    },
    nudge: undefined,
    reset(alpha) {
      if (!following) yaw = alpha + wrapAngle(yaw - base);
      base = alpha;
      shown = { alpha: following ? camera.alpha : yaw, beta: pitch };
      Object.assign(camera, { alpha: shown.alpha, beta: pitch, radius });
      driven = true;
    },
    frame(ms, behind) {
      if (driven) {
        // What moved the camera since the last frame was the player (a drag, its inertia, a limit).
        yaw += wrapAngle(camera.alpha - shown.alpha);
        pitch = Math.min(camera.upperBetaLimit ?? Math.PI, Math.max(camera.lowerBetaLimit ?? 0, pitch + camera.beta - shown.beta));
      } else {
        driven = true;
      }
      if ((behind !== undefined) !== following) {
        following = behind !== undefined;
        yaw = following ? 0 : camera.alpha; // turn keys on: straight behind him; off: where it looks now
      }
      radius = camera.radius;
      const wanted = { alpha: (behind ?? 0) + yaw, beta: pitch };
      const target = rig.nudge ? rig.nudge(wanted) : wanted;
      const k = follow(ms, EASE_MS);
      shown = {
        alpha: camera.alpha + wrapAngle(target.alpha - camera.alpha) * k,
        beta: camera.beta + (target.beta - camera.beta) * k,
      };
      camera.alpha = shown.alpha;
      camera.beta = shown.beta;
    },
    release() {
      driven = false;
    },
  };
  return rig;
}
