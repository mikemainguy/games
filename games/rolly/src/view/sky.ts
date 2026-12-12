import type { Mesh, Scene } from "@babylonjs/core";
import { type SkyOptions, createSkyEnvironment, showSkybox } from "@g/materials";

/**
 * Twilight over a sea of cloud (iss-7ac2kge): the island floats high above lavender cloud, with a
 * peach glow at the horizon where the sun has just set. Rolly's camera never tilts up (zoom only
 * changes its distance), so only the cloud sea and the haze towards the horizon ever show: no
 * stars or high cloud, which would cost start-up time for nothing.
 */
export const SKY: SkyOptions = {
  zenith: [0.07, 0.09, 0.27],
  horizon: [0.98, 0.66, 0.5],
  ground: [0.2, 0.17, 0.3],
  sun: [-0.4, 0.05, -0.7],
  sunColor: [0.5, 0.25, 0.12],
  cloudSea: { color: [0.88, 0.74, 0.86], shadow: [0.36, 0.31, 0.54], gap: [0.1, 0.1, 0.24], cover: 0.6 },
  seed: 11,
};

/** Shown on screen, so it needs more pixels than a sky that's only reflected. */
export const SKY_SIZE = 256;

/** The skybox behind the island. Rolly's materials are flat colours, so the sky is a backdrop only, not lighting. */
export function createSky(scene: Scene, size = SKY_SIZE): Mesh {
  return showSkybox(scene, createSkyEnvironment(scene, { ...SKY, size, apply: false }));
}
