// SPDX-License-Identifier: GPL-3.0-or-later
import { describe, expect, test } from "vitest";
import { generate, layoutOf } from "../../src/engine";
import { changesBetween } from "../../src/game/changes";
import { START, type Position } from "../../src/game/position";

const puzzle = generate("novice", 1);
const layout = layoutOf(puzzle);
const changes = (before: Position, after: Position) => changesBetween(puzzle, layout, before, after);
const nothing = { landed: [], left: [], marked: [], cleared: [], duels: [], solved: false };

describe("what a move did", () => {
  test("nothing", () => {
    expect(changes(START, START)).toEqual(nothing);
  });

  test("a square ruled out, and a dragon in its place", () => {
    const marked = { dragons: [], marks: [10] };
    const placed = { dragons: [10], marks: [] };
    expect(changes(START, marked)).toEqual({ ...nothing, marked: [10] });
    expect(changes(marked, placed)).toEqual({ ...nothing, landed: [10] });
    expect(changes(marked, START)).toEqual({ ...nothing, cleared: [10] });
    expect(changes(placed, START)).toEqual({ ...nothing, left: [10] });
  });

  test("a new dragon duels with each one it guards", () => {
    const [cell = 0] = puzzle.solution;
    const [near = 0] = layout.guarded[cell] ?? [];
    const one = { dragons: [near], marks: [] };
    const both = { dragons: [near, cell], marks: [] };
    expect(changes(one, both).duels).toEqual([[cell, near]]);
    // Both at once: one duel, not two.
    expect(changes(START, both).duels).toHaveLength(1);
  });

  test("the last dragon solves it, once", () => {
    const solved = { dragons: puzzle.solution, marks: [] };
    const almost = { dragons: puzzle.solution.slice(1), marks: [] };
    expect(changes(almost, solved)).toMatchObject({ solved: true, duels: [] });
    expect(changes(solved, solved).solved).toBe(false);
  });
});
