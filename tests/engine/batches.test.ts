// SPDX-License-Identifier: GPL-3.0-or-later
// Batches of puzzles: every one is fair (BRIEF.md, "Rules"), whatever its level and twists, and the
// hints alone finish it. The prototype isn't involved, so this stays when the generator moves on.
import { describe, expect, it } from "vitest";
import {
  boardSize,
  clashing,
  generate,
  layoutOf,
  LEVEL_RULE,
  LEVEL_TWISTS,
  LEVELS,
  mulberry32,
  nextStep,
  ray,
  solutions,
  solve,
  stateOf,
  TWISTS,
  type Board,
  type Generated,
  type Twist,
} from "../../src/engine/index.ts";
import { around, neighbours, reachOf } from "../../src/engine/geometry.ts";

/** Every clue on the board, with the board as it is without that clue and without its whole kind. */
function cluesOf(puzzle: Generated): { without: Board; bare: Board; last: boolean }[] {
  return (["runes", "lanterns", "portals"] as const).flatMap((kind) =>
    puzzle[kind].map((clue) => ({
      without: { ...puzzle, [kind]: puzzle[kind].filter((other: unknown) => other !== clue) },
      bare: { ...puzzle, [kind]: [] },
      last: puzzle[kind].length === 1,
    })),
  );
}

function expectFair(puzzle: Generated): void {
  const { level, size, twists, chambers, solution, fog } = puzzle;
  const { floor, ceiling, manyChains = Infinity } = LEVEL_RULE[level];
  expect(size).toBe(boardSize(level, twists));
  expect(clashing(twists)).toBe(false);

  // The dragons keep the rules: one per row, column and chamber, none on another's guarded squares.
  expect(solution.map((cell) => Math.floor(cell / size))).toEqual(solution.map((_, row) => row));
  expect(new Set(solution.map((cell) => cell % size)).size).toBe(size);
  expect(new Set(solution.map((cell) => chambers[cell])).size).toBe(size);
  for (const cell of solution) {
    const reached = reachOf(cell, size, twists);
    expect(solution.filter((other) => reached.includes(other))).toEqual([]);
  }

  // Every chamber is in one piece and shows outside the fog. A haunted castle has one more.
  const ids = [...new Set(chambers)].sort((a, b) => a - b);
  expect(ids).toHaveLength(twists.includes("haunted") ? size + 1 : size);
  for (const id of ids) {
    const cells = chambers.flatMap((other, cell) => (other === id ? [cell] : []));
    const reached = new Set(cells.slice(0, 1));
    for (const cell of reached) {
      for (const next of neighbours(cell, size)) if (chambers[next] === id) reached.add(next);
    }
    expect(reached.size).toBe(cells.length);
    expect(cells.some((cell) => !fog.includes(cell))).toBe(true);
  }

  // The clues tell the truth, and every twist drawn is there.
  for (const { cell, count } of puzzle.runes) {
    expect(around(cell, size).filter((other) => solution.includes(other))).toHaveLength(count);
  }
  for (const { cell, direction } of puzzle.lanterns) {
    expect(ray(cell, direction, size).some((other) => solution.includes(other))).toBe(true);
  }
  for (const [a, b] of puzzle.portals) expect(solution.includes(a)).toBe(solution.includes(b));
  expect(puzzle.runes.length > 0).toBe(twists.includes("runes"));
  expect(puzzle.lanterns.length > 0).toBe(twists.includes("lanterns"));
  expect(puzzle.portals.length > 0).toBe(twists.includes("portals"));
  expect(fog.length > 0).toBe(twists.includes("fog"));

  // One solution, found by logic of the level's difficulty.
  expect(solutions(puzzle, 2)).toEqual([solution]);
  const solved = solve(puzzle, ceiling);
  expect(solved).toMatchObject({ solved: true, dragons: solution });
  expect(solved.tier >= floor || (solved.counts.chain1 ?? 0) >= manyChains).toBe(true);

  // No clue is there for show: without it the level's logic isn't enough, and without the last one of its
  // kind there is more than one solution.
  for (const { without, bare, last } of cluesOf(puzzle)) {
    if (last) expect(solutions(bare, 2)).toHaveLength(2);
    else expect(solve(without, ceiling).solved).toBe(false);
  }
}

/**
 * Plays with hints only, as the game asks for them: from the dragons and marks on the board, not from the
 * solver's own state. `known` are squares the player already got right.
 */
function playByHints(puzzle: Generated, known: readonly number[] = []): void {
  const layout = layoutOf(puzzle);
  const dragons = known.filter((cell) => puzzle.solution.includes(cell));
  const marks = known.filter((cell) => !puzzle.solution.includes(cell));
  while (dragons.length < puzzle.size) {
    const step = nextStep(layout, stateOf(layout, dragons, marks));
    if (!step) throw new Error("no hint left");
    if (step.place.length + step.out.length === 0) throw new Error("a hint that changes nothing");
    expect(step.place.filter((cell) => !puzzle.solution.includes(cell))).toEqual([]);
    expect(puzzle.solution.filter((cell) => step.out.includes(cell))).toEqual([]);
    dragons.push(...step.place);
    marks.push(...step.out);
  }
  expect(dragons.sort((a, b) => a - b)).toEqual(puzzle.solution);
}

function check(puzzle: Generated): void {
  try {
    expectFair(puzzle);
    playByHints(puzzle);
    // Joining in halfway, with a random fifth of the squares filled in correctly.
    const random = mulberry32(puzzle.seed);
    playByHints(
      puzzle,
      puzzle.chambers.map((_, cell) => cell).filter(() => random() < 0.2),
    );
  } catch (error) {
    throw new Error(`${puzzle.level} ${puzzle.seed} ${puzzle.twists.join("+")}`, { cause: error });
  }
}

it("the easier levels draw only their own twists, and all of them", { timeout: 60_000 }, () => {
  for (const level of ["novice", "apprentice"] as const) {
    const drawn = new Set(Array.from({ length: 30 }, (_, seed) => generate(level, seed).twists).flat());
    expect([...drawn].sort()).toEqual([...LEVEL_TWISTS[level]].sort());
  }
});

const COMBINATIONS: Twist[][] = TWISTS.flatMap((first, i) => [
  [first],
  ...TWISTS.slice(i + 1).map((second) => [first, second]),
]).filter((twists) => !clashing(twists));

describe("puzzles are fair, and hints alone finish them", () => {
  for (const level of LEVELS) {
    it(`on ${level}`, { timeout: 60_000 }, () => {
      for (let seed = 1000; seed < 1010; seed++) check(generate(level, seed));
    });
  }

  // On Adept: it needs hard steps and still makes a puzzle for every pair quickly.
  it.each(COMBINATIONS.map((twists) => ({ name: twists.join(" and "), twists })))(
    "with $name",
    { timeout: 60_000 },
    ({ twists }) => {
      check(generate("adept", 7, twists));
    },
  );
});
