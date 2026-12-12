import { Constants, CubeMapToSphericalPolynomialTools, RawCubeTexture, type Scene } from "@babylonjs/core";
import { clamp01, mixRgb, type Rgb, smoothstep } from "./maps";

export interface SkyOptions {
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
  /** Face size in pixels. Default 64: the sky is smooth, so small is enough. */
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

/** The sky's colour in direction (x, y, z), normalised. Exported for tests. */
export function skyColor(x: number, y: number, z: number, options: SkyOptions = {}): Rgb {
  const { zenith, horizon, ground, sun, sunColor } = { ...DEFAULTS, ...options };
  const base =
    y >= 0 ? mixRgb(horizon, zenith, smoothstep(0, 0.6, y)) : mixRgb(horizon, ground, smoothstep(0, 0.25, -y));
  const len = Math.hypot(sun[0], sun[1], sun[2]) || 1;
  const cos = (x * sun[0] + y * sun[1] + z * sun[2]) / len;
  // A small bright disc plus a soft glow, so metals catch a highlight.
  const glow = smoothstep(0.99, 0.997, cos) + 0.5 * Math.pow(clamp01(cos), 24);
  return [clamp01(base[0] + sunColor[0] * glow), clamp01(base[1] + sunColor[1] * glow), clamp01(base[2] + sunColor[2] * glow)];
}

/** Builds the six RGBA8 faces of the sky. Exported for tests. */
export function skyFaces(size: number, options: SkyOptions = {}): Uint8Array[] {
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
        const c = skyColor(dx / len, dy / len, dz / len, options);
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
 * Show it as a backdrop with Babylon's own `scene.createDefaultSkybox(texture)`.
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
