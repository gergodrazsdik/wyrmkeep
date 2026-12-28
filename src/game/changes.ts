// SPDX-License-Identifier: GPL-3.0-or-later
// What a move did, for the effects and the sounds: they are told, and decide what to draw or play.

import type { Layout, Puzzle } from "../engine";
import { isSolved, type Position } from "./position";

export interface Changes {
  /** Dragons that came and went. */
  landed: readonly number[];
  left: readonly number[];
  /** Squares newly ruled out. */
  marked: readonly number[];
  /** Squares whose mark was wiped away, with nothing in its place. */
  cleared: readonly number[];
  /** Pairs that guard each other, one of them new. */
  duels: readonly (readonly [number, number])[];
  /** This move solved the puzzle. */
  solved: boolean;
}

const added = (before: readonly number[], after: readonly number[]) => after.filter((cell) => !before.includes(cell));

export function changesBetween(puzzle: Puzzle, layout: Layout, before: Position, after: Position): Changes {
  const landed = added(before.dragons, after.dragons);
  return {
    landed,
    left: added(after.dragons, before.dragons),
    marked: added(before.marks, after.marks),
    cleared: added(after.marks, before.marks).filter((cell) => !after.dragons.includes(cell)),
    duels: landed.flatMap((cell, i) =>
      after.dragons
        // Of two new ones, the pair counts once.
        .filter((other) => layout.guards[cell]?.has(other) && !landed.slice(0, i).includes(other))
        .map((other) => [cell, other] as const),
    ),
    solved: !isSolved(puzzle, before) && isSolved(puzzle, after),
  };
}
