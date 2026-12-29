// SPDX-License-Identifier: GPL-3.0-or-later
// The puzzle a level and a seed stand for. The seed picks the twists, then tries follow on the same
// random numbers until one gives a puzzle of the level.

import { attempt } from "./attempt";
import type { Puzzle } from "./puzzle";
import { mulberry32, shuffle, type Random } from "./random";
import { clashing, LEVEL_TWISTS, type Level, type Twist } from "./rules";

/**
 * The generator's version. Raise it, on purpose, with any change that makes a level and seed give a
 * different puzzle, and record the seed list again (`just record-seeds`). Share links carry it.
 */
export const GENERATOR_VERSION = 2;

/** Seeds are whole numbers from 0 to this. */
export const MAX_SEED = 0xffff_ffff;

/** So that a bug fails instead of hanging. */
const MAX_ATTEMPTS = 20_000;

/** The chance that a level draws no twist, and that it draws two. */
const DRAW: Record<Level, { none: number; two: number }> = {
  novice: { none: 0.25, two: 0 },
  apprentice: { none: 0.1, two: 0.25 },
  adept: { none: 0, two: 0.5 },
  sorcerer: { none: 0, two: 0.6 },
  archmage: { none: 0, two: 0.75 },
};

/**
 * After this many failed tries the twists didn't get along, and others are drawn. Counting tries, not
 * time, keeps a seed on the same puzzle on every device.
 */
const PATIENCE: Record<Level, number> = { novice: 150, apprentice: 120, adept: 60, sorcerer: 40, archmage: 30 };

function drawTwists(level: Level, random: Random): Twist[] {
  const { none, two } = DRAW[level];
  const roll = random();
  const count = roll < none ? 0 : roll > 1 - two ? 2 : 1;
  for (;;) {
    const twists = shuffle([...LEVEL_TWISTS[level]], random).slice(0, count);
    if (!clashing(twists)) return twists;
  }
}

export interface Generated extends Puzzle {
  seed: number;
  /** GENERATOR_VERSION when the puzzle was made. */
  version: number;
  /** How many tries it took. */
  attempts: number;
}

/**
 * generate() in short steps, for the worker: pauses many times during a try and after each one, and
 * yields the number of the try it is on. `twists` replaces the seed's own; only tests do that.
 */
export function* generating(level: Level, seed: number, twists?: readonly Twist[]): Generator<number, Generated, void> {
  if (!Number.isInteger(seed) || seed < 0 || seed > MAX_SEED) throw new RangeError(`not a seed: ${seed}`);
  const random = mulberry32(seed);
  let drawn = twists ?? drawTwists(level, random);
  for (let attempts = 1; attempts <= MAX_ATTEMPTS; attempts++) {
    const steps = attempt(level, drawn, random);
    let step = steps.next();
    for (; !step.done; step = steps.next()) yield attempts;
    const puzzle = step.value;
    if (puzzle) return { ...puzzle, seed, version: GENERATOR_VERSION, attempts };
    yield attempts;
    if (!twists && attempts % PATIENCE[level] === 0) drawn = drawTwists(level, random);
  }
  throw new Error(`no ${level} puzzle from seed ${seed} in ${MAX_ATTEMPTS} tries`);
}

/** The puzzle for a level and a seed. */
export function generate(level: Level, seed: number, twists?: readonly Twist[]): Generated {
  const tries = generating(level, seed, twists);
  for (;;) {
    const next = tries.next();
    if (next.done) return next.value;
  }
}
