// SPDX-License-Identifier: GPL-3.0-or-later
// One position per technique (positions.json), taken from real puzzles: the easiest step there is that
// technique, and it finds these squares. Chambers are letters; in the state "." is open, "x" is ruled
// out and "D" is a dragon.
import { describe, expect, it } from "vitest";
import {
  layoutOf,
  nextStep,
  solutions,
  stateOf,
  TECHNIQUE_TIER,
  type Board,
  type Technique,
} from "../../src/engine/index.ts";
import recorded from "./positions.json" with { type: "json" };

interface Position extends Omit<Board, "size" | "chambers"> {
  technique: Technique;
  /** The puzzle it comes from. */
  from: string;
  chambers: readonly string[];
  state: readonly string[];
  place: number[];
  out: number[];
}

const cellsWith = (rows: readonly string[], sign: string): number[] =>
  Array.from(rows.join("")).flatMap((other, cell) => (other === sign ? [cell] : []));

// JSON has no literal types and no tuples.
const positions = recorded as unknown as Position[];

const boardOf = ({ chambers, ...position }: Position): Board => ({
  ...position,
  size: chambers.length,
  chambers: Array.from(chambers.join("")).map((letter) => letter.charCodeAt(0) - 65),
});

describe("a position for each technique", () => {
  it("covers them all", () => {
    expect(positions.map((position) => position.technique)).toEqual(Object.keys(TECHNIQUE_TIER));
  });

  it.each(positions)("$technique", (position) => {
    const board = boardOf(position);
    const layout = layoutOf(board);
    const state = stateOf(layout, cellsWith(position.state, "D"), cellsWith(position.state, "x"));
    const tier = TECHNIQUE_TIER[position.technique];
    const { technique, place, out } = position;
    expect(nextStep(layout, state)).toMatchObject({ technique, tier, place, out });
    // With only easier techniques there is no step.
    if (tier > 1) expect(nextStep(layout, state, (tier - 1) as typeof tier)).toBeUndefined();
    // The step is true: brute force knows the one solution without any technique.
    const [solution = [], ...others] = solutions(board, 2);
    expect(others).toEqual([]);
    expect(solution).toEqual(expect.arrayContaining(place));
    expect(solution.filter((cell) => out.includes(cell))).toEqual([]);
  });
});
