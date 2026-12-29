// SPDX-License-Identifier: GPL-3.0-or-later
// The port makes the prototype's puzzles from the same seeds, after as many tries, and solves them as
// the prototype does: the same steps, in the same order, for the same reasons. The prototype is what was played and approved.
import { describe, expect, it } from "vitest";
import {
  GENERATOR_VERSION,
  clashing,
  generate,
  LEVEL_TWISTS,
  LEVELS,
  solutions,
  solve,
  TECHNIQUE_TIER,
  TWISTS,
  type Level,
  type Tier,
  type Twist,
} from "../../src/engine/index.ts";
import { fromPrototype, oldPuzzle, plainNew, plainOld, prototype } from "./prototype.ts";

const seen = new Set<string>();

function compare(level: Level, seed: number, twists?: readonly Twist[]): void {
  const [old, attempts] = oldPuzzle(level, seed, twists);
  const puzzle = fromPrototype(old);
  expect(generate(level, seed, twists)).toEqual({ ...puzzle, seed, version: GENERATOR_VERSION, attempts });
  // Without a ceiling, and with one too low to finish: the solver must also stop in the same place.
  for (const ceiling of [6, 2, 3] as const satisfies readonly Tier[]) {
    const before = prototype.solve(old, ceiling, true);
    const after = solve(puzzle, ceiling);
    const where = `${level} ${seed} ${puzzle.twists.join("+")} ceiling ${ceiling}`;
    expect(after.steps.map(plainNew), where).toEqual(before.steps.map(plainOld));
    expect([after.solved, after.tier, after.dragons], where).toEqual([before.solved, before.tier, before.dragons]);
    for (const step of after.steps) seen.add(step.technique);
    if (ceiling === 6) expect(after.dragons).toEqual(puzzle.solution);
  }
  expect(solutions(puzzle, 3)).toEqual([puzzle.solution]);
  // With the clues and the reach gone there are more solutions: both must find the same ones.
  const bare = { ...old, charms: [], runes: [], owls: [], portals: [] };
  expect(solutions(fromPrototype(bare), 20)).toEqual(prototype.solutions(bare, 20));
}

describe("the port matches the prototype", () => {
  for (const level of LEVELS) {
    it(`on ${level} puzzles`, { timeout: 60_000 }, () => {
      for (let seed = 1; seed <= 12; seed++) {
        // The easier levels draw from fewer twists than the prototype did, so they are told which.
        compare(level, seed, LEVEL_TWISTS[level] === TWISTS ? undefined : generate(level, seed).twists);
      }
    });
  }

  it("with every twist and every allowed pair of twists", { timeout: 120_000 }, () => {
    for (const [i, first] of TWISTS.entries()) {
      compare("apprentice", 100, [first]);
      for (const second of TWISTS.slice(i + 1)) {
        if (!clashing([first, second])) compare("apprentice", 100, [first, second]);
      }
    }
  });

  it("with every technique among them", () => {
    expect([...seen].sort()).toEqual(Object.keys(TECHNIQUE_TIER).sort());
  });
});
