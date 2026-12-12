import { type Family, PRESET_NAMES, PRESETS, type PresetName } from "@g/materials";

export interface Slot {
  name: PresetName;
  family: Family;
  /** Centre of the slot on the floor. */
  x: number;
  z: number;
}

/** Distance between slots, in metres. */
export const SPACING = 4;

/** One row per family (in preset order), each row centred on x = 0, rows centred on z = 0. */
export function layout(): Slot[] {
  const families = [...new Set(PRESET_NAMES.map((n) => PRESETS[n].family))];
  return families.flatMap((family, row) => {
    const names = PRESET_NAMES.filter((n) => PRESETS[n].family === family);
    return names.map((name, col) => ({
      name,
      family,
      x: (col - (names.length - 1) / 2) * SPACING,
      z: ((families.length - 1) / 2 - row) * SPACING,
    }));
  });
}
