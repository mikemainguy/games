import { ArcRotateCamera, type Scene, type TransformNode, Vector3 } from "@babylonjs/core";
import { alphaBehind } from "./steering";
import { follow, wrapAngle } from "./pose";
import { SETTINGS } from "../settings";
import { SIGHT, type Sightline, clearView } from "./cameraSight";
import { GLANCE } from "./glance";

/** Where the camera starts: a little above and behind her. */
export const CAMERA_BETA = SETTINGS.camera.beta;
export const CAMERA_RADIUS = SETTINGS.camera.radius;
export const CAMERA_ZOOM = SETTINGS.camera.zoom;
const EASE_MS = 220;

/** A camera that orbits the node following Mabel; the player drags and zooms it, and the arrows walk her instead. */
export function createFollowCamera(scene: Scene, focus: TransformNode): ArcRotateCamera {
  const camera = new ArcRotateCamera("camera", -Math.PI / 2, CAMERA_BETA, CAMERA_RADIUS, Vector3.Zero(), scene);
  camera.lockedTarget = focus;
  camera.minZ = 0.05;
  camera.maxZ = 2000;
  // The rig keeps the player's zoom within CAMERA_ZOOM; it may come nearer itself, to see past what's in the way.
  Object.assign(camera, { lowerRadiusLimit: SIGHT.nearest, upperRadiusLimit: CAMERA_ZOOM[1], lowerBetaLimit: 0.45, upperBetaLimit: 1.5, panningSensibility: 0, wheelPrecision: 40 });
  camera.inputs.removeByType("ArcRotateCameraKeyboardMoveInput"); // the arrows walk her; they don't turn the camera
  return camera;
}

export interface CameraRig {
  /** The player's turn away from straight behind her, from a drag. */
  readonly yaw: number;
  /**
   * Per frame: takes any drag or zoom since the last frame as the player's, then eases behind `heading`, plus their
   * turn; and if something's between it and her, comes in front of it (or tilts up over it) till the way is clear.
   */
  frame(ms: number, heading: number, glance?: number): void;
  /** Turns it by a controller's right stick (radians): `yaw` round her, `pitch` towards the horizon. It sticks, as a drag does. */
  look(yaw: number, pitch: number): void;
  /** Back behind her, at the height it started. */
  recentre(): void;
}

/**
 * The camera follows behind her as she turns; a drag turns it away from behind, and that turn sticks. `sight` says
 * how far it can be before something's in the way (cameraSight.ts); without it, nothing ever is.
 */
export function createCameraRig(camera: ArcRotateCamera, sight: Sightline = (_a, _b, radius) => radius): CameraRig {
  let yaw = 0;
  const start = camera.beta;
  let pitch = start;
  const limit = (beta: number) => Math.min(camera.upperBetaLimit ?? Math.PI, Math.max(camera.lowerBetaLimit ?? 0, beta));
  const zoom = (radius: number) => Math.min(CAMERA_ZOOM[1], Math.max(CAMERA_ZOOM[0], radius));
  let want = zoom(camera.radius);
  let shown = { alpha: camera.alpha, beta: camera.beta, radius: camera.radius };
  return {
    get yaw() {
      return yaw;
    },
    frame(ms, heading, glance = 0) {
      yaw = wrapAngle(yaw + wrapAngle(camera.alpha - shown.alpha)); // what moved it since last frame was a drag
      pitch = limit(pitch + camera.beta - shown.beta);
      want = zoom(want + camera.radius - shown.radius);
      const alpha = camera.alpha + wrapAngle(alphaBehind(heading) + yaw - camera.alpha) * follow(ms, EASE_MS);
      // A glance (glance.ts) looks from further back and higher, as far as it's over.
      const [far, high] = [want + (Math.max(want, GLANCE.radius) - want) * glance, pitch + (Math.min(pitch, GLANCE.beta) - pitch) * glance];
      const view = clearView({ alpha, beta: high, radius: far }, sight, camera.lowerBetaLimit ?? 0);
      const inward = (to: number, from: number) => follow(ms, to < from - 1e-3 ? SIGHT.inMs : SIGHT.outMs);
      const kBeta = view.beta < high ? inward(view.beta, camera.beta) : follow(ms, EASE_MS); // tilting up over something, or back
      shown = {
        alpha,
        beta: camera.beta + (view.beta - camera.beta) * kBeta,
        radius: camera.radius + (view.radius - camera.radius) * inward(view.radius, camera.radius),
      };
      Object.assign(camera, shown);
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
