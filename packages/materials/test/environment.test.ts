import { InternalTexture, InternalTextureSource, NullEngine, Scene } from "@babylonjs/core";
import { describe, expect, it } from "vitest";
import { createSkyEnvironment, skyColor, skyFaces } from "../src/environment";

const centre = (face: Uint8Array, size: number) => {
  const i = (Math.floor(size / 2) * size + Math.floor(size / 2)) * 4;
  return [face[i], face[i + 1], face[i + 2]];
};

describe("sky", () => {
  it("is blue overhead, pale at the horizon and dark underfoot", () => {
    const up = skyColor(0, 1, 0, { sunColor: [0, 0, 0] });
    const side = skyColor(1, 0, 0, { sunColor: [0, 0, 0] });
    const down = skyColor(0, -1, 0, { sunColor: [0, 0, 0] });
    expect(up[2]).toBeGreaterThan(up[0]);
    expect(side[0] + side[1] + side[2]).toBeGreaterThan(up[0] + up[1] + up[2]);
    expect(down[0] + down[1] + down[2]).toBeLessThan(side[0] + side[1] + side[2]);
  });

  it("is brightest towards the sun", () => {
    const sun = [0, 1, 0] as const;
    const at = skyColor(0, 1, 0, { sun, zenith: [0, 0, 0] });
    const away = skyColor(0.6, 0.8, 0, { sun, zenith: [0, 0, 0] });
    expect(at[0]).toBeGreaterThan(away[0]);
  });

  it("puts the zenith on the +Y face and the ground on the -Y face (Babylon's face order)", () => {
    const options = { sunColor: [0, 0, 0] as const, zenith: [0, 0, 1] as const, ground: [1, 0, 0] as const };
    const faces = skyFaces(8, options);
    expect(faces).toHaveLength(6);
    expect(centre(faces[2]!, 8)).toEqual([0, 0, 255]);
    expect(centre(faces[3]!, 8)).toEqual([255, 0, 0]);
  });

  it("builds a cube texture with diffuse lighting, set as the scene's environment", () => {
    const engine = new NullEngine();
    // NullEngine has no GL to make a raw cube texture with; stand in an empty one.
    (engine as unknown as { createRawCubeTexture: () => InternalTexture }).createRawCubeTexture = () => {
      const t = new InternalTexture(engine, InternalTextureSource.CubeRaw);
      t.isCube = true;
      return t;
    };
    const scene = new Scene(engine);
    const env = createSkyEnvironment(scene, { size: 8 });
    expect(scene.environmentTexture).toBe(env);
    expect(env.sphericalPolynomial).not.toBeNull();
    // Blue diffuse light grows upwards: the sky is above, the ground below.
    expect(env.sphericalPolynomial!.y.z).toBeGreaterThan(0);
    const other = createSkyEnvironment(scene, { size: 8, apply: false });
    expect(scene.environmentTexture).toBe(env);
    other.dispose();
    scene.getEngine().dispose();
  });
});
