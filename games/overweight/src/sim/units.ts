/** The sim weighs in kilograms; players read weights in pounds (the user, 2026-12-25). */
export const KG_PER_LB = 0.45359237;

/** Kilograms for a weight given in pounds. */
export const kgOf = (lbs: number) => lbs * KG_PER_LB;

/** A weight in whole pounds, for showing. */
export const poundsOf = (kg: number) => Math.round(kg / KG_PER_LB);

/** "19 lbs" (or "1 lb"), for labels, hints and the HUD. */
export function weightText(kg: number): string {
  const lbs = poundsOf(kg);
  return `${lbs} ${lbs === 1 ? "lb" : "lbs"}`;
}
