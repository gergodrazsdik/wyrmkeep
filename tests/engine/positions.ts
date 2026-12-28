// SPDX-License-Identifier: GPL-3.0-or-later
// One position per technique (positions.json), taken from real puzzles. Chambers are letters; in the
// state "." is open, "x" is ruled out and "D" is a dragon.
import type { Board, Technique } from "../../src/engine/index.ts";
import recorded from "./positions.json" with { type: "json" };

export interface RecordedPosition extends Omit<Board, "size" | "chambers"> {
  technique: Technique;
  /** The puzzle it comes from. */
  from: string;
  chambers: readonly string[];
  state: readonly string[];
  place: number[];
  out: number[];
}

/** The squares with this sign in the state. */
export const cellsWith = ({ state }: RecordedPosition, sign: string): number[] =>
  Array.from(state.join("")).flatMap((other, cell) => (other === sign ? [cell] : []));

// JSON has no literal types and no tuples.
export const positions = recorded as unknown as RecordedPosition[];

export const boardOf = ({ chambers, ...position }: RecordedPosition): Board => ({
  ...position,
  size: chambers.length,
  chambers: Array.from(chambers.join("")).map((letter) => letter.charCodeAt(0) - 65),
});
