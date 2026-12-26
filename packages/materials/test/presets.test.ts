import { Color3, Material, NullEngine, PBRMaterial, Scene } from "@babylonjs/core";
import { CellMaterial } from "@babylonjs/materials/cell/cellMaterial.js";
import { GradientMaterial } from "@babylonjs/materials/gradient/gradientMaterial.js";
import { createRng } from "@g/core";
import { afterEach, describe, expect, it } from "vitest";
import { makeMaterial, PRESET_NAMES, PRESETS, type PresetName } from "../src";
import type { PixelMap } from "../src/maps";
import { createNoise } from "../src/noise";
import { circuitLayout } from "../src/presets/emissive";

const SIZE = 64;
const mapsFor = (name: PresetName, seed: number, color = PRESETS[name].color) => {
  const def = PRESETS[name];
  if (def.kind !== "pbr") return {};
  return def.maps({ noise: createNoise(seed), rng: createRng(seed), color, size: SIZE });
};

/** Mean absolute byte difference between two columns of a map. */
const columnDiff = (map: PixelMap, a: number, b: number) => {
  let sum = 0;
  for (let y = 0; y < map.size; y++) {
    for (let c = 0; c < 3; c++) sum += Math.abs(map.data[(y * map.size + a) * 4 + c]! - map.data[(y * map.size + b) * 4 + c]!);
  }
  return sum / (map.size * 3);
};

let engine: NullEngine | undefined;
const newScene = () => {
  engine = new NullEngine();
  return new Scene(engine);
};
afterEach(() => engine?.dispose());

describe("presets", () => {
  it("has the 25 presets across eight families", () => {
    expect(PRESET_NAMES).toHaveLength(25);
    const families = new Set(PRESET_NAMES.map((n) => PRESETS[n].family));
    expect([...families].sort()).toEqual(["emissive", "glass", "liquid", "metallic", "organic", "stone", "textile", "toon"]);
    for (const n of PRESET_NAMES) expect(PRESETS[n].description).toMatch(/\w/);
  });

  it.each(PRESET_NAMES.filter((n) => PRESETS[n].kind === "pbr"))("%s: same seed, same pixels; maps tile", (name) => {
    const a = mapsFor(name, 5);
    const b = mapsFor(name, 5);
    expect(Object.keys(a).length).toBeGreaterThan(0);
    for (const [key, map] of Object.entries(a)) {
      expect(map.size).toBe(SIZE);
      expect(map.data).toEqual(b[key as keyof typeof b]!.data);
      // The seam (last column → first) is no rougher than typical neighbouring columns.
      let typical = 0;
      for (let x = 0; x < SIZE - 1; x++) typical = Math.max(typical, columnDiff(map, x, x + 1));
      expect(columnDiff(map, SIZE - 1, 0)).toBeLessThanOrEqual(typical + 1);
    }
  });

  it("gives a different variant for a different seed", () => {
    for (const name of ["rustedIron", "woodGrain", "marble", "circuitry", "glazedTile"] as const) {
      expect(mapsFor(name, 1).albedo!.data).not.toEqual(mapsFor(name, 2).albedo!.data);
    }
  });
});

describe("makeMaterial", () => {
  it.each(PRESET_NAMES)("%s builds a standard Babylon material on a headless engine", (name) => {
    const scene = newScene();
    const m = makeMaterial(scene, name, { size: 8 });
    expect(m).toBeInstanceOf(Material);
    expect(m.name).toBe(`materials.${name}`);
    if (PRESETS[name].kind === "pbr") {
      expect(m).toBeInstanceOf(PBRMaterial);
      expect(m.getActiveTextures().length).toBeGreaterThan(0);
    }
  });

  it("uses CellMaterial and GradientMaterial for the toon presets", () => {
    const scene = newScene();
    const cel = makeMaterial(scene, "celShaded", { tint: "#ff0000" }) as CellMaterial;
    expect(cel).toBeInstanceOf(CellMaterial);
    expect(cel.diffuseColor.equals(new Color3(1, 0, 0))).toBe(true);
    const grad = makeMaterial(scene, "flatGradient", { tint: new Color3(0, 1, 0) }) as GradientMaterial;
    expect(grad).toBeInstanceOf(GradientMaterial);
    expect(grad.topColor.g).toBe(1);
    expect(grad.bottomColor.g).toBeCloseTo(0.3);
  });

  it("applies tint, roughness, scale and name", () => {
    const scene = newScene();
    const plain = makeMaterial(scene, "polishedGold", { size: 4 }) as PBRMaterial;
    const blue = makeMaterial(scene, "polishedGold", { size: 4, tint: "#0000ff", roughness: 0.5, scale: 3, name: "g" }) as PBRMaterial;
    expect(blue.name).toBe("g");
    expect(blue.roughness).toBe(0.5);
    expect(plain.roughness).toBe(1);
    // Roughness comes from the ORM map's green channel, never its (opaque) alpha.
    expect(plain.useRoughnessFromMetallicTextureAlpha).toBe(false);
    expect(plain.useRoughnessFromMetallicTextureGreen).toBe(true);
    const glass = makeMaterial(scene, "clearGlass", { size: 4, tint: "#0000ff" }) as PBRMaterial;
    expect(glass.albedoColor.equals(new Color3(0, 0, 1))).toBe(true);
    // Generated colour maps follow the tint too.
    const goldBlue = mapsFor("polishedGold", 1, [0, 0, 1]).albedo!.data;
    expect(goldBlue[2]).toBeGreaterThan(goldBlue[0]!);
    const tex = blue.albedoTexture as unknown as { uScale: number; vScale: number; gammaSpace: boolean };
    expect([tex.uScale, tex.vScale, tex.gammaSpace]).toEqual([3, 3, true]);
    expect((blue.bumpTexture as unknown as { gammaSpace: boolean }).gammaSpace).toBe(false);
  });

  it("disposes its textures with the material", () => {
    const scene = newScene();
    const m = makeMaterial(scene, "rustedIron", { size: 4 });
    const before = scene.textures.length;
    expect(before).toBeGreaterThanOrEqual(3);
    m.dispose();
    expect(scene.textures.length).toBe(before - 3);
  });

  it("animates: scrolls water ripples and pulses circuitry until disposed", () => {
    const scene = newScene();
    const water = makeMaterial(scene, "water", { size: 4 }) as PBRMaterial;
    const board = makeMaterial(scene, "circuitry", { size: 4 }) as PBRMaterial;
    const still = makeMaterial(scene, "water", { size: 4, animate: false }) as PBRMaterial;
    const engineAny = scene.getEngine() as unknown as { getDeltaTime: () => number };
    engineAny.getDeltaTime = () => 250;
    const glow: number[] = [];
    for (let i = 0; i < 4; i++) {
      scene.onBeforeRenderObservable.notifyObservers(scene);
      glow.push(board.emissiveIntensity);
    }
    const ripples = water.bumpTexture as unknown as { uOffset: number; vOffset: number };
    expect(ripples.uOffset).toBeCloseTo(0.02);
    expect(ripples.vOffset).toBeCloseTo(0.035);
    expect((still.bumpTexture as unknown as { uOffset: number }).uOffset).toBe(0);
    expect(new Set(glow).size).toBeGreaterThan(1);
    for (const g of glow) {
      expect(g).toBeGreaterThanOrEqual(0.35);
      expect(g).toBeLessThanOrEqual(1.4);
    }
    const ripplesTex = water.bumpTexture as unknown as { uOffset: number };
    water.dispose();
    board.dispose();
    scene.onBeforeRenderObservable.notifyObservers(scene);
    expect(ripplesTex.uOffset).toBeCloseTo(0.02);
    expect(board.emissiveIntensity).toBe(glow[3]);
  });

  it("rejects an unknown preset", () => {
    expect(() => makeMaterial(newScene(), "plaid" as PresetName)).toThrow(/Unknown material preset "plaid"/);
  });
});

describe("circuit layout", () => {
  it("is repeatable and draws traces, pads and bare board", () => {
    const rng = createRng(9);
    const a = circuitLayout(() => rng.next());
    const kinds = new Set<number>();
    for (let i = 0; i < 64 * 64; i++) kinds.add(a((i % 64) / 64 + 0.004, Math.floor(i / 64) / 64 + 0.004));
    expect(kinds).toEqual(new Set([0, 1, 2]));
    const rng1 = createRng(4);
    const rng2 = createRng(4);
    const l1 = circuitLayout(() => rng1.next());
    const l2 = circuitLayout(() => rng2.next());
    expect(l1(0.3, 0.7)).toBe(l2(0.3, 0.7));
  });
});
