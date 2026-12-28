// SPDX-License-Identifier: GPL-3.0-or-later
// The engine's public face: rules, puzzles, the solver. No DOM, no clock, no Math.random (AGENTS.md).

export { ray } from "./geometry";
export { layoutOf, type Chamber, type Group, type Layout, type Line, type Unit } from "./layout";
export type { Board, Direction, Lantern, Puzzle, Runestone } from "./puzzle";
export { mulberry32, type Random } from "./random";
export {
  boardSize,
  clashing,
  LEVEL_RULE,
  LEVELS,
  TECHNIQUE_TIER,
  TWISTS,
  type Level,
  type Technique,
  type Tier,
  type Twist,
} from "./rules";
export { solutions } from "./solutions";
export { nextStep, solve, type Solution } from "./solver";
export { applyStep, DRAGON, hauntedChamber, OPEN, OUT, stateOf, type State } from "./state";
export type { Finding, Flaw, Link, Step } from "./step";
