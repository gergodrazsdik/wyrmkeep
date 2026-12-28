// SPDX-License-Identifier: GPL-3.0-or-later
// The premade chamber shapes. A stamped shape keeps its exact outline: it never grows and its walls
// never move.

import { at, range } from "./list";
import { shuffle, type Random } from "./random";

/** Reordering or renaming these changes the puzzles of existing seeds. */
const SHAPES = {
  crown: ["X.X.X", "XXXXX"],
  tower: ["X.X", "XXX", "XXX", "XXX"],
  sword: [".X.", ".X.", ".X.", "XXX", ".X."],
  serpent: ["XXX", "X..", "XXX", "..X", "XXX"],
  goblet: ["XXX", "XXX", ".X.", "XXX"],
  moon: [".XX", "XX.", "X..", "XX.", ".XX"],
  hat: ["..X..", ".XXX.", "XXXXX"],
  wings: ["X...X", "XX.XX", "XXXXX", "..X.."],
  bolt: ["..X", ".XX", "XX.", "X.."],
  egg: [".X.", "XXX", "XXX", ".X."],
  key: ["XX...", "XXXXX", "XX.X."],
  flame: [".X..", ".XX.", "XXXX", ".XX."],
} as const satisfies Record<string, readonly string[]>;
export type ShapeName = keyof typeof SHAPES;

export const SHAPE_NAMES = Object.keys(SHAPES) as ShapeName[];

export interface Stamped {
  name: ShapeName;
  chamber: number;
  cells: readonly number[];
}

/** The squares of a shape with its top left corner on a square, mirrored or not. */
function cellsOf(name: ShapeName, row: number, column: number, mirrored: boolean, size: number): number[] {
  return SHAPES[name].flatMap((line: string, r) =>
    range(line.length)
      .filter((c) => line.at(mirrored ? -1 - c : c) === "X")
      .map((c) => (row + r) * size + column + c),
  );
}

/**
 * Finds a free spot where a shape covers exactly one dragon and no other seed. `seeds` are the squares
 * the chambers grow from; the first `size` of them are the dragons.
 */
export function stamp(
  size: number,
  seeds: readonly number[],
  taken: ReadonlySet<number>,
  random: Random,
): Stamped | undefined {
  for (const name of shuffle([...SHAPE_NAMES], random).slice(0, 4)) {
    const height = SHAPES[name].length;
    const width = SHAPES[name][0].length;
    // A mirrored key looks wrong, but the number is drawn all the same.
    const mirrored = random() < 0.5 && name !== "key";
    for (let i = 0; i < 12; i++) {
      const row = (random() * (size - height + 1)) | 0;
      const column = (random() * (size - width + 1)) | 0;
      const cells = cellsOf(name, row, column, mirrored, size);
      if (cells.some((cell) => taken.has(cell))) continue;
      const inside = range(seeds.length).filter((chamber) => cells.includes(at(seeds, chamber)));
      const [chamber] = inside;
      if (chamber !== undefined && inside.length === 1 && chamber < size) return { name, chamber, cells };
    }
  }
  return undefined;
}
