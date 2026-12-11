import { type Level, parseLevel } from "./level";

/**
 * Rolly's levels, in order (dec-egqw12v). Each line is a row of block columns,
 * the first line the far (north) row: a digit is the tier, a letter is a tier with a coin
 * (a = 0, b = 1, c = 2, d = 3), "." is a hole. The ball starts at `start`.
 */
export const LEVELS: readonly Level[] = [
  parseLevel(
    "Steps",
    ["001100", "0b1110", "00a01b", "a00011", "000a0b", "00000a"],
    { col: 0, row: 0 },
  ),
  parseLevel(
    "Gaps",
    ["a0..1bc", "00.0112", "00a.1c1", ".0...10", "b01.a00", "00.0.0a", "0000.00"],
    { col: 0, row: 0 },
  ),
  parseLevel(
    "Summit",
    ["..1bc2..", ".a11c2d.", "001.b23d", "a00b1.c3", "0.0a11c2", "000.0b12", ".a000011", "..000.0."],
    { col: 2, row: 0 },
  ),
];
