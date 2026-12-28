// SPDX-License-Identifier: GPL-3.0-or-later
// A puzzle as data. Squares are numbered row by row from 0.

import type { Level, Twist } from "./rules";
import type { ShapeName } from "./shapes";

/** The directions a lantern can shine in: 0 is up, then clockwise in eighths. */
export type Direction = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7;

export interface Runestone {
  cell: number;
  /** Dragons on the eight squares around it. */
  count: number;
}

export interface Lantern {
  cell: number;
  direction: Direction;
}

/** What the player sees and the solver works from. */
export interface Board {
  /** Squares along a side. */
  size: number;
  twists: readonly Twist[];
  /** Each square's chamber. In the fog the player can't see it, and the solver doesn't use it. */
  chambers: readonly number[];
  runes: readonly Runestone[];
  lanterns: readonly Lantern[];
  portals: readonly (readonly [number, number])[];
  /** The squares in the fog. */
  fog: readonly number[];
}

export interface Puzzle extends Board {
  level: Level;
  /** The dragons' squares, one per row, top to bottom. */
  solution: readonly number[];
  /** The chambers with a premade shape. */
  shapes: readonly { name: ShapeName; chamber: number }[];
}
