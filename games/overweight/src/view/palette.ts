import { Color3, type Scene, StandardMaterial } from "@babylonjs/core";

/** The game's colours: a toy workshop in red, green, cream and brass. */
export const COLOURS = {
  tunic: new Color3(0.18, 0.55, 0.28),
  skin: new Color3(1.0, 0.8, 0.66),
  hat: new Color3(0.8, 0.16, 0.2),
  white: new Color3(0.97, 0.96, 0.93),
  dark: new Color3(0.12, 0.1, 0.1),
  floor: new Color3(0.55, 0.36, 0.22),
  wall: new Color3(0.72, 0.2, 0.22),
  ledge: new Color3(0.42, 0.27, 0.17),
  brass: new Color3(0.82, 0.64, 0.26),
  wicker: new Color3(0.78, 0.6, 0.36),
  door: new Color3(0.2, 0.45, 0.3),
  cocoa: new Color3(0.36, 0.2, 0.12),
  sack: new Color3(0.7, 0.58, 0.4),
  crate: new Color3(0.5, 0.36, 0.22),
  ice: new Color3(0.72, 0.9, 1.0),
  flame: new Color3(0.95, 0.42, 0.12),
  green: new Color3(0.3, 0.85, 0.4),
  wraps: [new Color3(0.85, 0.2, 0.25), new Color3(0.2, 0.5, 0.85), new Color3(0.95, 0.75, 0.2), new Color3(0.55, 0.3, 0.75), new Color3(0.2, 0.7, 0.5)],
} as const;

/** A flat-coloured material, cached by name so each is made once per scene. */
export function paint(scene: Scene, name: string, colour: Color3, alpha = 1): StandardMaterial {
  const found = scene.getMaterialByName(name);
  if (found) return found as StandardMaterial;
  const m = new StandardMaterial(name, scene);
  m.diffuseColor = colour;
  m.specularColor = new Color3(0.08, 0.08, 0.08);
  m.alpha = alpha;
  return m;
}
