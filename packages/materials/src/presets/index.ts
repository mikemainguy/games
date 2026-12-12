import type { Preset } from "../preset";
import { circuitry, neonTube } from "./emissive";
import { clearGlass, frostedGlass, soapBubble, tintedCrystal } from "./glass";
import { ice, water } from "./liquid";
import { brushedSteel, hammeredCopper, polishedGold, rustedIron } from "./metallic";
import { bark, leather, moss, woodGrain } from "./organic";
import { glazedTile, marble } from "./stone";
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
  moss,
  leather,
  bark,
  neonTube,
  circuitry,
  marble,
  glazedTile,
  water,
  ice,
  celShaded,
  flatGradient,
} as const satisfies Record<string, Preset>;

export type PresetName = keyof typeof PRESETS;

export const PRESET_NAMES = Object.keys(PRESETS) as PresetName[];
