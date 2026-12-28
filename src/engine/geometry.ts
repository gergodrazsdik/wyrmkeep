// SPDX-License-Identifier: GPL-3.0-or-later
// Which squares lie where on a board of size × size.

import { range } from "./list";
import type { Direction } from "./puzzle";
import { TWIST_KIND, type Twist } from "./rules";

/** Row and column steps, by Direction. */
const STEPS = [
  [-1, 0],
  [-1, 1],
  [0, 1],
  [1, 1],
  [1, 0],
  [1, -1],
  [0, -1],
  [-1, -1],
] as const;

const KNIGHT_STEPS = [
  [-2, -1],
  [-2, 1],
  [-1, -2],
  [-1, 2],
  [1, -2],
  [1, 2],
  [2, -1],
  [2, 1],
] as const;

export const rowOf = (cell: number, size: number): number => Math.floor(cell / size);
export const columnOf = (cell: number, size: number): number => cell % size;

/** The squares a dragon guards beyond its own row, column and chamber. */
export function reachOf(cell: number, size: number, twists: readonly Twist[]): number[] {
  const row = rowOf(cell, size);
  const column = columnOf(cell, size);
  const wrap = (x: number) => (x + size) % size;
  const reached = new Set<number>();
  const add = (r: number, c: number) => {
    if (r >= 0 && c >= 0 && r < size && c < size) reached.add(r * size + c);
  };
  for (const [dr, dc] of STEPS) {
    if (twists.includes("loop")) add(wrap(row + dr), wrap(column + dc));
    else add(row + dr, column + dc);
    if (twists.includes("fire") && dr !== 0 && dc !== 0) {
      for (let i = 2; i < size; i++) add(row + dr * i, column + dc * i);
    }
  }
  if (twists.includes("leap")) for (const [dr, dc] of KNIGHT_STEPS) add(row + dr, column + dc);
  reached.delete(cell);
  return [...reached];
}

const reachTables = new Map<string, readonly (readonly number[])[]>();

/** reachOf for every square. The solver asks for the same few tables again and again, so they are kept. */
export function reachTable(size: number, twists: readonly Twist[]): readonly (readonly number[])[] {
  const reaching = twists.filter((twist) => TWIST_KIND[twist] === "reach").sort();
  const key = `${size}:${reaching.join()}`;
  let table = reachTables.get(key);
  if (!table) {
    table = range(size * size).map((cell) => reachOf(cell, size, reaching));
    reachTables.set(key, table);
  }
  return table;
}

/** The up to eight squares around a runestone. They never wrap around the edges. */
export const around = (cell: number, size: number): number[] => reachOf(cell, size, []);

/** The squares a lantern shines on, nearest first. */
export function ray(cell: number, direction: Direction, size: number): number[] {
  const [dr, dc] = STEPS[direction];
  const cells: number[] = [];
  let row = rowOf(cell, size) + dr;
  let column = columnOf(cell, size) + dc;
  while (row >= 0 && column >= 0 && row < size && column < size) {
    cells.push(row * size + column);
    row += dr;
    column += dc;
  }
  return cells;
}

/** The up to four squares that share a side: up, down, left, right. */
export function neighbours(cell: number, size: number): number[] {
  const row = rowOf(cell, size);
  const column = columnOf(cell, size);
  const cells: number[] = [];
  if (row > 0) cells.push(cell - size);
  if (row < size - 1) cells.push(cell + size);
  if (column > 0) cells.push(cell - 1);
  if (column < size - 1) cells.push(cell + 1);
  return cells;
}

/** Whether a direction runs along a row or a column, not diagonally. */
export const isStraight = (direction: Direction): boolean => direction % 2 === 0;
