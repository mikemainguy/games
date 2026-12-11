/**
 * A level as plain data, with no Babylon, so it tests in isolation. The levels themselves are in levels.ts.
 */

/** Width and depth of one block column, in world units. A tier is 1 unit high. */
export const CELL = 2;

export interface Cell {
  col: number;
  row: number;
  /** Tier: the top surface is at y = height. */
  height: number;
}

export interface Level {
  name: string;
  cols: number;
  rows: number;
  /** Every solid cell, in a fixed order (row by row from the south), so bodies are created the same way every run. */
  cells: Cell[];
  /** Where the ball starts. */
  start: Cell;
  /** The blocks holding a coin, in level order. */
  coins: Cell[];
  /** The cell at a grid position, or undefined for a hole or outside the grid. */
  at(col: number, row: number): Cell | undefined;
}

/** Coin letters: a coin on a block of tier 0 (a) to 9 (j). */
const COIN_TIERS = "abcdefghij";

export function parseLevel(name: string, layout: readonly string[], start: { col: number; row: number }): Level {
  const rows = layout.length;
  const cols = layout[0]!.length;
  const grid: (Cell | undefined)[][] = [];
  const cells: Cell[] = [];
  const coins: Cell[] = [];
  for (let row = 0; row < rows; row++) {
    const line = layout[rows - 1 - row]!;
    if (line.length !== cols) throw new Error(`Level ${name} row ${row} has ${line.length} columns, expected ${cols}`);
    grid.push([]);
    for (let col = 0; col < cols; col++) {
      const char = line[col]!;
      if (char === ".") {
        grid[row]!.push(undefined);
        continue;
      }
      const coinTier = COIN_TIERS.indexOf(char);
      if (coinTier < 0 && !/^[0-9]$/.test(char)) throw new Error(`Level ${name} has an unknown character "${char}"`);
      const cell = { col, row, height: coinTier < 0 ? Number(char) : coinTier };
      grid[row]!.push(cell);
      cells.push(cell);
      if (coinTier >= 0) coins.push(cell);
    }
  }
  const at = (col: number, row: number) => grid[row]?.[col];
  const startCell = at(start.col, start.row);
  if (!startCell) throw new Error(`Level ${name}'s start must be a solid block`);
  if (coins.includes(startCell)) throw new Error(`Level ${name} has a coin on its start block`);
  return { name, cols, rows, cells, start: startCell, coins, at };
}

/** The world x/z of a cell's centre; the grid is centred on the origin. */
export function cellCenter(level: Pick<Level, "cols" | "rows">, { col, row }: { col: number; row: number }) {
  return { x: (col - (level.cols - 1) / 2) * CELL, z: (row - (level.rows - 1) / 2) * CELL };
}

/** The cell under a world x/z, or undefined over a hole or off the island. */
export function cellAt(level: Level, x: number, z: number): Cell | undefined {
  return level.at(Math.floor(x / CELL + level.cols / 2), Math.floor(z / CELL + level.rows / 2));
}

/**
 * Cells reachable from `from` with the moves in `moves`. Returns each reachable cell's distance in moves.
 */
export function reachable(level: Level, from: Cell): Map<Cell, number> {
  const distance = new Map<Cell, number>([[from, 0]]);
  const queue = [from];
  for (let i = 0; i < queue.length; i++) {
    const cell = queue[i]!;
    for (const next of moves(level, cell)) {
      if (distance.has(next)) continue;
      distance.set(next, distance.get(cell)! + 1);
      queue.push(next);
    }
  }
  return distance;
}

const DIRECTIONS = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
] as const;

/**
 * Where the ball can go from a cell in one move, to the four sides:
 * roll to a neighbour at most one tier up (a jump), or leap a one-block hole
 * to a block no higher than this one.
 */
export function moves(level: Level, { col, row, height }: Cell): Cell[] {
  const result: Cell[] = [];
  for (const [dc, dr] of DIRECTIONS) {
    const next = level.at(col + dc, row + dr);
    if (next) {
      if (next.height - height <= 1) result.push(next);
      continue;
    }
    const inside = col + dc >= 0 && col + dc < level.cols && row + dr >= 0 && row + dr < level.rows;
    const far = level.at(col + 2 * dc, row + 2 * dr);
    if (inside && far && far.height <= height) result.push(far);
  }
  return result;
}
