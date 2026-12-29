// SPDX-License-Identifier: GPL-3.0-or-later
// The engine's public face: rules, puzzles, the solver, the generator. No DOM, no clock, no Math.random (AGENTS.md).

export { GENERATOR_VERSION, generate, generating, MAX_SEED, type Generated } from "./generate";
export { ray } from "./geometry";
export { layoutOf, type Chamber, type Group, type Layout, type Line, type Unit } from "./layout";
export type { Board, Direction, Lantern, Puzzle, Runestone } from "./puzzle";
export { mulberry32, shuffle, type Random } from "./random";
export {
  boardSize,
  clashing,
  LEVEL_RULE,
  LEVEL_TWISTS,
  LEVELS,
  TECHNIQUE_TIER,
  TWISTS,
  type Level,
  type Technique,
  type Tier,
  type Twist,
} from "./rules";
export { SHAPE_NAMES, type ShapeName } from "./shapes";
export { solutions } from "./solutions";
export { nextStep, solve, type Solution } from "./solver";
export { applyStep, DRAGON, hauntedChamber, OPEN, OUT, stateOf, type State } from "./state";
export type { Finding, Flaw, Link, Step } from "./step";
