import { type AbstractMesh, Ray, type Scene, type TransformNode, Vector3 } from "@babylonjs/core";
import { SETTINGS } from "../settings";

/** Keeping her in sight (dec-a2tka3w): how close it may come, the gap kept in front of what's in the way, how high it may tilt. */
export const SIGHT = SETTINGS.camera.sight;

/** How far the camera can be from her, along a line `alpha`, `beta` (an orbit camera's angles), before something's in the way. */
export type Sightline = (alpha: number, beta: number, radius: number) => number;

/** Big enough to hide her: standing at least 0.3 m and 0.5 m across. Not pickets, poles, rails, chicks or the ground. */
export function hidesHer(mesh: AbstractMesh): boolean {
  if (!mesh.isPickable || !mesh.isVisible || !mesh.isEnabled() || mesh.visibility < 0.5 || mesh.infiniteDistance) return false;
  const size = mesh.getBoundingInfo().boundingBox.extendSizeWorld;
  return size.y * 2 >= 0.3 && Math.max(size.x, size.z) * 2 >= 0.5;
}

/** Where an orbit camera at these angles sits, from what it looks at. */
export const offset = (alpha: number, beta: number, radius: number) =>
  new Vector3(Math.cos(alpha) * Math.sin(beta), Math.cos(beta), Math.sin(alpha) * Math.sin(beta)).scaleInPlace(radius);

/** Rays from `focus` out to where the camera would be, against what hides her. */
export function createSightline(scene: Scene, focus: TransformNode): Sightline {
  const ray = new Ray(Vector3.Zero(), Vector3.Up(), 1);
  return (alpha, beta, radius) => {
    ray.origin.copyFrom(focus.getAbsolutePosition());
    ray.direction.copyFrom(offset(alpha, beta, 1));
    ray.length = radius;
    const hit = scene.pickWithRay(ray, hidesHer);
    return hit?.hit ? hit.distance : radius;
  };
}

/**
 * Where to put the camera so she's seen: as asked, if nothing's in the way; else in front of what is, a `margin`
 * short; and if that's nearer than `closest`, tilted up towards `highest` (smallest beta), a step at a time, till
 * there's room (or as high as it goes, as near as it must).
 */
export function clearView(want: { alpha: number; beta: number; radius: number }, sight: Sightline, highest: number, s = SIGHT): { beta: number; radius: number } {
  const fit = (beta: number) => {
    const clear = sight(want.alpha, beta, want.radius);
    return clear >= want.radius ? want.radius : clear - s.margin;
  };
  let radius = fit(want.beta);
  if (radius >= want.radius || radius >= s.closest) return { beta: want.beta, radius: Math.max(s.nearest, radius) };
  for (let step = 1; step <= s.tiltSteps; step++) {
    const beta = want.beta + ((highest - want.beta) * step) / s.tiltSteps;
    radius = fit(beta);
    if (radius >= s.closest || step === s.tiltSteps) return { beta, radius: Math.max(s.nearest, radius) };
  }
  return { beta: want.beta, radius: Math.max(s.nearest, radius) }; // tiltSteps 0: only ever zooms
}
