import { ArcRotateCamera, type Scene, type TransformNode, Vector3 } from "@babylonjs/core";
import { alphaBehind } from "./steering";
import { follow, wrapAngle } from "./pose";
import { SETTINGS } from "../settings";

/** Where the camera starts: a little above and behind her. */
export const CAMERA_BETA = SETTINGS.camera.beta;
export const CAMERA_RADIUS = SETTINGS.camera.radius;
const EASE_MS = 220;

/** A camera that orbits the node following Mabel; the player drags and zooms it, and the arrows walk her instead. */
export function createFollowCamera(scene: Scene, focus: TransformNode): ArcRotateCamera {
  const camera = new ArcRotateCamera("camera", -Math.PI / 2, CAMERA_BETA, CAMERA_RADIUS, Vector3.Zero(), scene);
  camera.lockedTarget = focus;
  camera.minZ = 0.05;
  camera.maxZ = 2000;
  Object.assign(camera, { lowerRadiusLimit: 2.2, upperRadiusLimit: 16, lowerBetaLimit: 0.45, upperBetaLimit: 1.5, panningSensibility: 0, wheelPrecision: 40 });
  camera.checkCollisions = true; // pulled in by houses and hedges (town.ts marks them)
  camera.collisionRadius.setAll(0.3);
  camera.inputs.removeByType("ArcRotateCameraKeyboardMoveInput"); // the arrows walk her; they don't turn the camera
  return camera;
}

export interface CameraRig {
  /** The player's turn away from straight behind her, from a drag. */
  readonly yaw: number;
  /** Per frame: takes any drag since the last frame as the player's, then eases behind `heading`, plus their turn. */
  frame(ms: number, heading: number): void;
  /** Turns it by a controller's right stick (radians): `yaw` round her, `pitch` towards the horizon. It sticks, as a drag does. */
  look(yaw: number, pitch: number): void;
  /** Back behind her, at the height it started. */
  recentre(): void;
}

/** The camera follows behind her as she turns; a drag turns it away from behind, and that turn sticks. */
export function createCameraRig(camera: ArcRotateCamera): CameraRig {
  let yaw = 0;
  const start = camera.beta;
  let pitch = start;
  const limit = (beta: number) => Math.min(camera.upperBetaLimit ?? Math.PI, Math.max(camera.lowerBetaLimit ?? 0, beta));
  let shown = { alpha: camera.alpha, beta: camera.beta };
  return {
    get yaw() {
      return yaw;
    },
    frame(ms, heading) {
      yaw = wrapAngle(yaw + wrapAngle(camera.alpha - shown.alpha)); // what moved it since last frame was a drag
      pitch = limit(pitch + camera.beta - shown.beta);
      const k = follow(ms, EASE_MS);
      const alpha = alphaBehind(heading) + yaw;
      shown = { alpha: camera.alpha + wrapAngle(alpha - camera.alpha) * k, beta: camera.beta + (pitch - camera.beta) * k };
      camera.alpha = shown.alpha;
      camera.beta = shown.beta;
    },
    look(dYaw, dPitch) {
      yaw = wrapAngle(yaw + dYaw);
      pitch = limit(pitch + dPitch);
    },
    recentre() {
      [yaw, pitch] = [0, start];
    },
  };
}
