import { InternalTexture, InternalTextureSource, type NullEngine } from "@babylonjs/core";

/**
 * For tests: NullEngine has no GL to make raw cube textures with, so
 * createSkyEnvironment would throw on it. This gives it an empty cube texture
 * instead. Call it on the engine (e.g. from @g/testing's createHeadlessScene)
 * before building a view that uses a generated sky.
 */
export function allowRawCubeTextures(engine: NullEngine): NullEngine {
  (engine as unknown as { createRawCubeTexture: () => InternalTexture }).createRawCubeTexture = () => {
    const texture = new InternalTexture(engine, InternalTextureSource.CubeRaw);
    texture.isCube = true;
    return texture;
  };
  return engine;
}
