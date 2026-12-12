import { NullEngine, Scene } from "@babylonjs/core";
import { describe, expect, it } from "vitest";
import { createSkyEnvironment, skyColor, skyFaces } from "../src/environment";
import { allowRawCubeTextures } from "../src/testing";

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
    allowRawCubeTextures(engine);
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

const sea = { color: [1, 1, 1] as [number, number, number], shadow: [0.5, 0.5, 0.6] as [number, number, number], gap: [0, 0, 0.2] as [number, number, number] };

describe("sky features", () => {
  const plain = { sunColor: [0, 0, 0] as [number, number, number] };

  it("draws a cloud sea below the horizon: clouds, shade and gaps, seeded", () => {
    const below = Array.from({ length: 400 }, (_, i) => {
      const a = (i / 400) * Math.PI * 2;
      return skyColor(Math.cos(a) * 0.6, -0.8, Math.sin(a) * 0.6, { ...plain, cloudSea: sea, seed: 3 });
    });
    const brightness = below.map(([r, g, b]) => r + g + b);
    expect(Math.max(...brightness)).toBeGreaterThan(2.4); // lit tops
    expect(Math.min(...brightness)).toBeLessThan(1); // gaps
    expect(skyColor(0.6, -0.8, 0, { ...plain, cloudSea: sea, seed: 3 })).toEqual(skyColor(0.6, -0.8, 0, { ...plain, cloudSea: sea, seed: 3 }));
    // Above the horizon the sea changes nothing.
    expect(skyColor(0, 0.5, 0.86, { ...plain, cloudSea: sea })).toEqual(skyColor(0, 0.5, 0.86, plain));
    // Fully clear means only gaps; fully covered means only cloud.
    expect(skyColor(0, -1, 0, { ...plain, cloudSea: { ...sea, cover: 0 } })).toEqual([0, 0, 0.2]);
    expect(skyColor(0, -1, 0, { ...plain, cloudSea: { ...sea, cover: 1 } })[2]).toBeGreaterThan(0.5);
  });

  it("adds stars and wisps above the horizon only", () => {
    const night = { ...plain, zenith: [0, 0, 0] as [number, number, number], horizon: [0, 0, 0] as [number, number, number] };
    const up = Array.from({ length: 2000 }, (_, i) => skyColor(Math.sin(i) * 0.5, 0.8, Math.cos(i * 1.3) * 0.3, { ...night, stars: 1 }));
    expect(up.some(([r]) => r > 0.3)).toBe(true);
    expect(up.filter(([r]) => r > 0.05).length).toBeLessThan(up.length / 4); // stars, not a glow
    expect(skyColor(0, -0.8, 0.6, { ...night, stars: 1 })).toEqual(skyColor(0, -0.8, 0.6, night));
    const wispy = Array.from({ length: 400 }, (_, i) => skyColor(Math.sin(i), 0.5, Math.cos(i), { ...night, wisps: { color: [1, 1, 1], cover: 0.6 } }));
    expect(wispy.some(([r]) => r > 0.2)).toBe(true);
  });
});

describe("showSkybox", () => {
  it("shows the sky as an unpickable backdrop", async () => {
    const { NullEngine, Scene } = await import("@babylonjs/core");
    const { allowRawCubeTextures } = await import("../src/testing");
    const { showSkybox } = await import("../src");
    const engine = new NullEngine();
    allowRawCubeTextures(engine);
    const scene = new Scene(engine);
    const sky = createSkyEnvironment(scene, { size: 4, cloudSea: sea, stars: 0.5 });
    const box = showSkybox(scene, sky);
    expect([box.name, box.isPickable, box.infiniteDistance]).toEqual(["materials.skybox", false, true]);
    expect(scene.environmentTexture).toBe(sky);
    engine.dispose();
  });
});
