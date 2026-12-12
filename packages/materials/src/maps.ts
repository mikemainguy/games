/** An RGB colour, each channel 0–1 (sRGB, as you would pick it). */
export type Rgb = readonly [number, number, number];

/** A square RGBA8 image, row 0 at v = 0. */
export interface PixelMap {
  size: number;
  data: Uint8Array;
}

/** A square field of floats, row 0 at v = 0. Used as a height map for normals. */
export interface HeightField {
  size: number;
  data: Float32Array;
}

export const clamp01 = (x: number): number => (x < 0 ? 0 : x > 1 ? 1 : x);
export const mix = (a: number, b: number, t: number): number => a + (b - a) * t;
export const mixRgb = (a: Rgb, b: Rgb, t: number): Rgb => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
export const scaleRgb = (c: Rgb, k: number): Rgb => [c[0] * k, c[1] * k, c[2] * k];
export const smoothstep = (e0: number, e1: number, x: number): number => {
  const t = clamp01((x - e0) / (e1 - e0));
  return t * t * (3 - 2 * t);
};

const byte = (x: number): number => Math.round(clamp01(x) * 255);

/** Calls `fn` at every pixel centre (u, v in 0–1) and stores the RGBA it returns. */
export function paint(size: number, fn: (u: number, v: number) => readonly [number, number, number, number?]): PixelMap {
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    const v = (y + 0.5) / size;
    for (let x = 0; x < size; x++) {
      const [r, g, b, a = 1] = fn((x + 0.5) / size, v);
      const i = (y * size + x) * 4;
      data[i] = byte(r);
      data[i + 1] = byte(g);
      data[i + 2] = byte(b);
      data[i + 3] = byte(a);
    }
  }
  return { size, data };
}

/** Samples `fn` at every pixel centre into a height field. */
export function sampleHeight(size: number, fn: (u: number, v: number) => number): HeightField {
  const data = new Float32Array(size * size);
  for (let y = 0; y < size; y++) {
    const v = (y + 0.5) / size;
    for (let x = 0; x < size; x++) data[y * size + x] = fn((x + 0.5) / size, v);
  }
  return { size, data };
}

/** Reads a height field at a pixel, wrapping at the edges (fields tile). */
export function heightAt(field: HeightField, x: number, y: number): number {
  const s = field.size;
  return field.data[(((y % s) + s) % s) * s + (((x % s) + s) % s)] as number;
}

/**
 * Turns a height field into a tangent-space normal map (OpenGL convention, +Y up).
 * Central differences wrap at the edges, so the normal map tiles too.
 *
 * @param strength how many tile-widths of rise one unit of height is; higher is bumpier
 */
export function normalMap(field: HeightField, strength: number): PixelMap {
  const { size } = field;
  const k = strength * size * 0.5;
  return paint(size, (u, v) => {
    const x = Math.floor(u * size);
    const y = Math.floor(v * size);
    const dx = (heightAt(field, x + 1, y) - heightAt(field, x - 1, y)) * k;
    const dy = (heightAt(field, x, y + 1) - heightAt(field, x, y - 1)) * k;
    const len = Math.hypot(dx, dy, 1);
    return [(-dx / len) * 0.5 + 0.5, (-dy / len) * 0.5 + 0.5, 1 / len * 0.5 + 0.5];
  });
}

/**
 * Packs occlusion, roughness and metalness into one map (R, G, B), the layout
 * Babylon's PBRMaterial reads from metallicTexture.
 */
export function ormMap(size: number, fn: (u: number, v: number) => readonly [ao: number, rough: number, metal: number]): PixelMap {
  return paint(size, (u, v) => {
    const [ao, rough, metal] = fn(u, v);
    return [ao, rough, metal, 1];
  });
}

/** Reads a height field at texture coordinates (u, v), wrapping. */
export function valueAt(field: HeightField, u: number, v: number): number {
  return heightAt(field, Math.floor(u * field.size), Math.floor(v * field.size));
}
