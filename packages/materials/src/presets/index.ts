import type { Preset } from "../preset";
import { circuitry, neonTube } from "./emissive";
import { clearGlass, frostedGlass, soapBubble, tintedCrystal } from "./glass";
import { ice, water } from "./liquid";
import { brushedSteel, hammeredCopper, polishedGold, rustedIron } from "./metallic";
import { bark, leather, moss, planks, woodGrain } from "./organic";
import { brick, glazedTile, marble } from "./stone";
import { burlap, wallpaper, wrappingPaper } from "./textile";
import { celShaded, flatGradient } from "./toon";

/** Every preset, by name, in gallery order (grouped by family). */
export const PRESETS = {
  brushedSteel,
  polishedGold,
  hammeredCopper,
  rustedIron,
  clearGlass,
  frostedGlass,
  tintedCrystal,
  soapBubble,
  woodGrain,
  planks,
  moss,
  leather,
  bark,
  neonTube,
  circuitry,
  marble,
  glazedTile,
  brick,
  water,
  ice,
  celShaded,
  flatGradient,
  wallpaper,
  wrappingPaper,
  burlap,
} as const satisfies Record<string, Preset>;

export type PresetName = keyof typeof PRESETS;

export const PRESET_NAMES = Object.keys(PRESETS) as PresetName[];
