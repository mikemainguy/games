import { Constants, CubeMapToSphericalPolynomialTools, type Mesh, RawCubeTexture, type Scene } from "@babylonjs/core";
import type { Rgb } from "./maps";
import { type SkyFeatures, skyShader } from "./sky";

/** The gradient, the sun, and optionally a cloud sea, wisps and stars (sky.ts). */
export interface SkyOptions extends SkyFeatures {
  /** Colour straight up. */
  zenith?: Rgb;
  /** Colour at the horizon. */
  horizon?: Rgb;
  /** Colour straight down. */
  ground?: Rgb;
  /** Direction towards the sun, any length. Default: high in the south-west. */
  sun?: readonly [number, number, number];
  /** Sun disc colour; [0, 0, 0] for no sun. */
  sunColor?: Rgb;
  /** Face size in pixels. Default 64, enough for lighting; use 256 or more when it's shown with showSkybox. */
  size?: number;
  /** Also set it as scene.environmentTexture. Default true. */
  apply?: boolean;
}

const DEFAULTS = {
  zenith: [0.16, 0.36, 0.72] as Rgb,
  horizon: [0.95, 0.95, 0.93] as Rgb,
  ground: [0.32, 0.29, 0.25] as Rgb,
  sun: [-0.5, 0.75, -0.45] as const,
  sunColor: [1, 0.95, 0.85] as Rgb,
};

/**
 * Face order and axes match Babylon's own cube-map tools: +X, -X, +Y, -Y, +Z, -Z,
 * each [normal, axis for file x, axis for file y]. Rows run top to bottom.
 */
const FACES: readonly (readonly [Rgb, Rgb, Rgb])[] = [
  [[1, 0, 0], [0, 0, -1], [0, -1, 0]],
  [[-1, 0, 0], [0, 0, 1], [0, -1, 0]],
  [[0, 1, 0], [1, 0, 0], [0, 0, 1]],
  [[0, -1, 0], [1, 0, 0], [0, 0, -1]],
  [[0, 0, 1], [1, 0, 0], [0, -1, 0]],
  [[0, 0, -1], [-1, 0, 0], [0, -1, 0]],
];

/** The sky's colour in direction (x, y, z), normalised. Exported for tests; skyFaces builds the shader once. */
export function skyColor(x: number, y: number, z: number, options: SkyOptions = {}): Rgb {
  return skyShader({ ...DEFAULTS, ...options }, options)(x, y, z);
}

/** Builds the six RGBA8 faces of the sky. Exported for tests. */
export function skyFaces(size: number, options: SkyOptions = {}): Uint8Array[] {
  const shade = skyShader({ ...DEFAULTS, ...options }, options);
  return FACES.map(([n, ax, ay]) => {
    const data = new Uint8Array(size * size * 4);
    for (let row = 0; row < size; row++) {
      const v = ((row + 0.5) / size) * 2 - 1;
      for (let col = 0; col < size; col++) {
        const u = ((col + 0.5) / size) * 2 - 1;
        const dx = n[0] + ax[0] * u + ay[0] * v;
        const dy = n[1] + ax[1] * u + ay[1] * v;
        const dz = n[2] + ax[2] * u + ay[2] * v;
        const len = Math.hypot(dx, dy, dz);
        const c = shade(dx / len, dy / len, dz / len);
        const i = (row * size + col) * 4;
        data[i] = Math.round(c[0] * 255);
        data[i + 1] = Math.round(c[1] * 255);
        data[i + 2] = Math.round(c[2] * 255);
        data[i + 3] = 255;
      }
    }
    return data;
  });
}

/**
 * A generated gradient sky for image-based lighting: metals and glass reflect
 * it, and its diffuse light (spherical polynomial) is computed on the CPU, so
 * nothing is downloaded. Call it once per scene before making shiny materials.
 * Show it as the backdrop too with showSkybox.
 */
export function createSkyEnvironment(scene: Scene, options: SkyOptions = {}): RawCubeTexture {
  const size = options.size ?? 64;
  const faces = skyFaces(size, options);
  const texture = new RawCubeTexture(
    scene,
    faces,
    size,
    Constants.TEXTUREFORMAT_RGBA,
    Constants.TEXTURETYPE_UNSIGNED_BYTE,
    true,
    false,
    Constants.TEXTURE_TRILINEAR_SAMPLINGMODE,
  );
  texture.name = "materials.sky";
  texture.gammaSpace = true;
  const [right, left, up, down, front, back] = faces;
  texture.sphericalPolynomial = CubeMapToSphericalPolynomialTools.ConvertCubeMapToSphericalPolynomial({
    right: right!,
    left: left!,
    up: up!,
    down: down!,
    front: front!,
    back: back!,
    size,
    format: Constants.TEXTUREFORMAT_RGBA,
    type: Constants.TEXTURETYPE_UNSIGNED_BYTE,
    gammaSpace: true,
  });
  if (options.apply ?? true) scene.environmentTexture = texture;
  return texture;
}

/**
 * Shows a sky from createSkyEnvironment as the scene's backdrop: a large box that follows the camera,
 * drawn behind everything. Make the sky at 256 px or more per face, so it isn't blurry on screen.
 */
export function showSkybox(scene: Scene, sky: RawCubeTexture, size = 1000): Mesh {
  const box = scene.createDefaultSkybox(sky, true, size, 0, false)!;
  box.name = "materials.skybox";
  box.isPickable = false;
  return box;
}
