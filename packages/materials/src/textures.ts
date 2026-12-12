import { Constants, RawTexture, type Scene, Texture } from "@babylonjs/core";
import type { PixelMap } from "./maps";

export interface TextureOptions {
  /** Colour maps (albedo, emissive) are sRGB; data maps (normal, ORM) are linear. */
  gamma: boolean;
  /** Repeats across the mesh's UVs. */
  scale: number;
}

/** Uploads a generated map as a repeating, mipmapped Babylon texture. */
export function toTexture(scene: Scene, name: string, map: PixelMap, { gamma, scale }: TextureOptions): RawTexture {
  const texture = new RawTexture(
    map.data,
    map.size,
    map.size,
    Constants.TEXTUREFORMAT_RGBA,
    scene,
    true,
    false,
    Constants.TEXTURE_TRILINEAR_SAMPLINGMODE,
    Constants.TEXTURETYPE_UNSIGNED_BYTE,
  );
  texture.name = name;
  texture.gammaSpace = gamma;
  texture.wrapU = Texture.WRAP_ADDRESSMODE;
  texture.wrapV = Texture.WRAP_ADDRESSMODE;
  texture.uScale = scale;
  texture.vScale = scale;
  return texture;
}
