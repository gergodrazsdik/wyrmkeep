// SPDX-License-Identifier: GPL-3.0-or-later
import { describe, expect, it } from "vitest";
import { neighbours, ray, reachOf } from "../../src/engine/geometry.ts";
import { boardSize, clashing, mulberry32, solve, type Board } from "../../src/engine/index.ts";

const sorted = (cells: number[]) => cells.sort((a, b) => a - b);

describe("the squares a dragon guards", () => {
  it("are the ones that touch it", () => {
    expect(sorted(reachOf(0, 5, []))).toEqual([1, 5, 6]);
    expect(sorted(reachOf(12, 5, []))).toEqual([6, 7, 8, 11, 13, 16, 17, 18]);
  });

  it("run along the whole diagonals with dragonfire", () => {
    expect(sorted(reachOf(0, 5, ["fire"]))).toEqual([1, 5, 6, 12, 18, 24]);
  });

  it("include a knight's jump with the griffin", () => {
    expect(sorted(reachOf(0, 5, ["leap"]))).toEqual([1, 5, 6, 7, 11]);
  });

  it("wrap around the edges in the endless corridor", () => {
    expect(sorted(reachOf(0, 5, ["loop"]))).toEqual([1, 4, 5, 6, 9, 20, 21, 24]);
  });
});

describe("the board", () => {
  it("knows a lantern's light and a square's neighbours", () => {
    expect(ray(12, 0, 5)).toEqual([7, 2]);
    expect(ray(12, 3, 5)).toEqual([18, 24]);
    expect(ray(4, 2, 5)).toEqual([]);
    expect(neighbours(0, 5)).toEqual([5, 1]);
    expect(neighbours(12, 5)).toEqual([7, 17, 11, 13]);
  });

  it("grows when the knight's jump needs the room", () => {
    expect(boardSize("novice", [])).toBe(7);
    expect(boardSize("novice", ["leap"])).toBe(8);
    expect(boardSize("adept", ["leap", "runes"])).toBe(9);
    expect(boardSize("archmage", ["leap"])).toBe(9);
  });

  it("never mixes twists that don't work together", () => {
    expect(clashing(["leap", "fire"])).toBe(true);
    expect(clashing(["fog", "haunted"])).toBe(true);
    expect(clashing(["fire", "fog"])).toBe(false);
  });
});

describe("the random numbers", () => {
  it("are the same for the same seed", () => {
    const [a, b] = [mulberry32(42), mulberry32(42)];
    const numbers = [a(), a(), a()];
    expect([b(), b(), b()]).toEqual(numbers);
    expect(numbers.every((x) => x >= 0 && x < 1)).toBe(true);
    expect(mulberry32(43)()).not.toBe(numbers[0]);
  });
});

describe("the solver", () => {
  it("doesn't guess: a board with several solutions stays open", () => {
    // Five chambers that are the five rows say nothing about the columns.
    const board: Board = {
      size: 5,
      twists: [],
      chambers: Array.from({ length: 25 }, (_, cell) => Math.floor(cell / 5)),
      runes: [],
      lanterns: [],
      portals: [],
      fog: [],
    };
    const { solved, dragons } = solve(board);
    expect(solved).toBe(false);
    expect(dragons).toEqual([]);
  });
});
