// SPDX-License-Identifier: GPL-3.0-or-later
// The page's one engine worker, and the seed of the puzzle it makes ahead.

import { MAX_SEED, type Level } from "../engine";
import { startEngine } from "../worker/client";

export const engine = startEngine();

let ahead: { level: Level; seed: number } | undefined;

const randomSeed = () => Math.floor(Math.random() * (MAX_SEED + 1));

/** A seed for a new puzzle: the one made ahead if it has this level. */
export const newSeed = (level: Level): number => (ahead?.level === level ? ahead.seed : randomSeed());

/** Starts on the puzzle that will probably be asked for next. */
export function makeAhead(level: Level): void {
  ahead = { level, seed: randomSeed() };
  engine.makeAhead(ahead.level, ahead.seed);
}

/** Starts on one of this level unless there is one already, on a screen that a game is started from. */
export function expect(level: Level): void {
  if (ahead?.level !== level) makeAhead(level);
}
