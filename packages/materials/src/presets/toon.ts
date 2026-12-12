import { Color3 } from "@babylonjs/core";
import { CellMaterial } from "@babylonjs/materials/cell/cellMaterial.js";
import { GradientMaterial } from "@babylonjs/materials/gradient/gradientMaterial.js";
import { scaleRgb } from "../maps";
import type { CustomPreset } from "../preset";

/** Cel shading from @babylonjs/materials: light falls off in hard bands. */
export const celShaded: CustomPreset = {
  kind: "custom",
  family: "toon",
  description: "Cel-shaded: flat colour with hard light bands (Babylon's CellMaterial).",
  color: [0.95, 0.45, 0.25],
  build: (scene, name, { color }) => {
    const m = new CellMaterial(name, scene);
    m.diffuseColor = new Color3(...color);
    m.computeHighLevel = true;
    return m;
  },
};

/** A two-colour vertical gradient in the mesh's own space (Babylon's GradientMaterial). */
export const flatGradient: CustomPreset = {
  kind: "custom",
  family: "toon",
  description: "Flat gradient: the tint at the top fading to a deep shade at the bottom (GradientMaterial).",
  color: [0.35, 0.75, 0.95],
  build: (scene, name, { color }) => {
    const m = new GradientMaterial(name, scene);
    m.topColor = new Color3(...color);
    m.bottomColor = new Color3(...scaleRgb(color, 0.3));
    m.offset = 0;
    m.smoothness = 1;
    m.scale = 1;
    return m;
  },
};
