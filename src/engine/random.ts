// SPDX-License-Identifier: GPL-3.0-or-later
// The one random number generator: mulberry32, seeded with an unsigned 32-bit integer. Every random
// choice comes from it, so a level and a seed always give the same puzzle.

import { at } from "./list";

/** Returns numbers in [0, 1). */
export type Random = () => number;

export function mulberry32(seed: number): Random {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Shuffles a list in place (Fisher-Yates) and returns it. */
export function shuffle<T>(list: T[], random: Random): T[] {
  for (let i = list.length - 1; i > 0; i--) {
    const j = (random() * (i + 1)) | 0;
    const item = at(list, i);
    list[i] = at(list, j);
    list[j] = item;
  }
  return list;
}

/** One item of a list that isn't empty. */
export const pick = <T>(list: readonly T[], random: Random): T => at(list, (random() * list.length) | 0);
