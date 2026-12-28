// SPDX-License-Identifier: GPL-3.0-or-later
// In each recorded position (positions.ts) the easiest step there is that technique, and it finds these squares.
import { describe, expect, it } from "vitest";
import { layoutOf, nextStep, solutions, stateOf, TECHNIQUE_TIER } from "../../src/engine/index.ts";
import { boardOf, cellsWith, positions } from "./positions.ts";

describe("a position for each technique", () => {
  it("covers them all", () => {
    expect(positions.map((position) => position.technique)).toEqual(Object.keys(TECHNIQUE_TIER));
  });

  it.each(positions)("$technique", (position) => {
    const board = boardOf(position);
    const layout = layoutOf(board);
    const state = stateOf(layout, cellsWith(position, "D"), cellsWith(position, "x"));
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
