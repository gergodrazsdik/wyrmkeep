// SPDX-License-Identifier: GPL-3.0-or-later
// A sentence for every technique in both languages, from the recorded positions. The snapshot is there
// to be read: a change in it is a change in what the player reads.
import { describe, expect, it } from "vitest";
import {
  applyStep,
  generate,
  hauntedChamber,
  layoutOf,
  nextStep,
  stateOf,
  type Chamber,
  type Step,
  type Twist,
} from "../../src/engine/index.ts";
import { chamberColours } from "../../src/game/colours.ts";
import { describeStep, squareName } from "../../src/i18n/hints.ts";
import { languages } from "../../src/i18n/messages.ts";
import { boardOf, cellsWith, positions } from "../engine/positions.ts";

const colours = chamberColours(0);

describe("hint sentences", () => {
  it.each(positions)("tell $technique", (position) => {
    const board = boardOf(position);
    const layout = layoutOf(board);
    const step = nextStep(layout, stateOf(layout, cellsWith(position, "D"), cellsWith(position, "x")));
    if (!step) throw new Error("no step");
    expect(languages.map((language) => describeStep({ step, size: board.size, colours }, language))).toMatchSnapshot();
  });

  const chamber = (id: number, foggy = false): Chamber => ({ kind: "chamber", id, foggy, cells: [], set: new Set() });
  const base = { cells: [0], place: [], out: [1, 2], tier: 3 } as const;
  const made: Record<string, Step> = {
    "both chambers empty": {
      ...base,
      technique: "shadow",
      twin: undefined,
      flaw: { why: "haunted", groups: [chamber(0), chamber(1)] },
    },
    "a portal without its twin": {
      ...base,
      technique: "shadow",
      out: [5],
      twin: 9,
      flaw: { why: "portal", cell: 12 },
    },
    "two chambers beside the fog": {
      ...base,
      technique: "pair",
      chambers: [chamber(2, true), chamber(3, true)],
      lines: [
        { kind: "row", id: 0, cells: [], set: new Set() },
        { kind: "row", id: 4, cells: [], set: new Set() },
      ],
      owners: "chambers",
      spare: false,
    },
  };
  it.each(Object.entries(made))("tell %s", (_, step) => {
    expect(
      languages.map((language) => describeStep({ step, size: 7, colours, haunted: 4 }, language)),
    ).toMatchSnapshot();
  });

  it("leave no placeholder open, on the way through whole puzzles", () => {
    const twists: Twist[][] = [["runes"], ["lanterns"], ["portals"], ["haunted"], ["fog"]];
    for (const [seed, twist] of twists.entries()) {
      const puzzle = generate("adept", seed, twist);
      const layout = layoutOf(puzzle);
      const state = stateOf(layout);
      for (let step = nextStep(layout, state); step; step = nextStep(layout, state)) {
        const told = { step, size: puzzle.size, colours, haunted: hauntedChamber(layout, state) };
        for (const language of languages) expect(describeStep(told, language)).toMatch(/^[^{}]+\.$/);
        applyStep(layout, state, step);
      }
    }
  });
});

describe("squareName", () => {
  it("is the column's letter and the row's number", () => {
    expect([0, 6, 7, 48].map((cell) => squareName(cell, 7))).toEqual(["A1", "G1", "A2", "G7"]);
  });
});
