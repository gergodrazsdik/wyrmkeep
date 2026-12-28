// SPDX-License-Identifier: GPL-3.0-or-later
// The solver: always the cheapest step, never a guess. A finished solve proves that the solution is
// the only one, and the techniques it took grade the puzzle.

import { layoutOf, type Layout } from "./layout";
import type { Board } from "./puzzle";
import { TECHNIQUE_TIER, type Technique, type Tier } from "./rules";
import { applyStep, DRAGON, stateOf, type State } from "./state";
import type { Step } from "./step";
import {
  chain,
  claimedLine,
  crossroads,
  fatalSquare,
  type Finder,
  lastSquare,
  readClues,
  runePatterns,
  sharedLines,
} from "./techniques";

const LADDER: readonly (readonly [Tier, Finder])[] = [
  [1, readClues],
  [1, lastSquare],
  [2, crossroads],
  [2, claimedLine],
  [3, fatalSquare],
  [4, sharedLines(2, "pair")],
  [4, runePatterns],
  [4, sharedLines(3, "triple")],
  [4, sharedLines(4, "quad")],
  [5, chain("chain1", 1, 1)],
  [6, chain("chain2", 2, 3)],
];

/** The easiest step from here with techniques up to a tier. */
export function nextStep(layout: Layout, state: State, ceiling: Tier = 6): Step | undefined {
  for (const [tier, find] of LADDER) {
    if (tier > ceiling) break;
    const finding = find(layout, state);
    if (finding) return { ...finding, tier: TECHNIQUE_TIER[finding.technique] };
  }
  return undefined;
}

export interface Solution {
  /** Every dragon was found. */
  solved: boolean;
  /** The hardest technique's tier, 0 if there was no step at all. */
  tier: Tier | 0;
  /** How often each technique was needed. */
  counts: Partial<Record<Technique, number>>;
  steps: Step[];
  /** The dragons found, in the order of their squares. */
  dragons: number[];
}

export function solve(board: Board, ceiling: Tier = 6): Solution {
  const layout = layoutOf(board);
  const state = stateOf(layout);
  const steps: Step[] = [];
  const counts: Solution["counts"] = {};
  let left = board.size;
  let tier: Solution["tier"] = 0;
  while (left > 0) {
    const step = nextStep(layout, state, ceiling);
    if (!step) break;
    applyStep(layout, state, step);
    left -= step.place.length;
    if (step.tier > tier) tier = step.tier;
    counts[step.technique] = (counts[step.technique] ?? 0) + 1;
    steps.push(step);
  }
  const dragons = [...state.keys()].filter((cell) => state[cell] === DRAGON);
  return { solved: left === 0, tier, counts, steps, dragons };
}
