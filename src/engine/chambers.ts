// SPDX-License-Identifier: GPL-3.0-or-later
// Making the chambers: growing them round the dragons, rolling in the fog, and moving walls.

import { columnOf, neighbours, rowOf } from "./geometry";
import { at, range } from "./list";
import { pick, shuffle, type Random } from "./random";
import type { Stamped } from "./shapes";

export interface Castle {
  size: number;
  /** Each square's chamber. */
  chambers: number[];
  /** Set pieces: squares that keep their chamber. */
  fixed: ReadonlySet<number>;
  /** The chambers with a premade shape. No square may join them. */
  shaped: ReadonlySet<number>;
}

/**
 * Grows a chamber from every seed until the castle is full. Sizes run from one square to a huge area,
 * because each chamber grows with its own greed. Undefined if a shape walls something off.
 */
export function growChambers(
  size: number,
  seeds: readonly number[],
  shapes: readonly Stamped[],
  random: Random,
): Castle | undefined {
  const NONE = -1;
  const chambers = new Array<number>(size * size).fill(NONE);
  const greed = seeds.map(() => {
    // Multiplied out: the ** operator may round differently from one browser to the next.
    const r = random();
    return 0.05 + r * r * r;
  });
  const fixed = new Set<number>();
  const shaped = new Set(shapes.map((shape) => shape.chamber));
  seeds.forEach((cell, chamber) => (chambers[cell] = chamber));
  const give = (chamber: number, cells: readonly number[]) => {
    for (const cell of cells) {
      chambers[cell] = chamber;
      fixed.add(cell);
    }
  };
  for (const shape of shapes) give(shape.chamber, shape.cells);

  // Set pieces: one chamber may own a whole row, a whole column or both, and one may stay a single square.
  const free = shuffle(
    range(size).filter((chamber) => !shaped.has(chamber)),
    random,
  );
  const owner = at(free, 0);
  const claim = (cells: readonly number[]) => {
    if (cells.every((cell) => chambers[cell] === NONE || chambers[cell] === owner)) give(owner, cells);
  };
  const row = rowOf(at(seeds, owner), size);
  const column = columnOf(at(seeds, owner), size);
  const roll = random();
  if (roll < 0.5) claim(range(size).map((c) => row * size + c));
  if (roll > 0.25 && roll < 0.75) claim(range(size).map((r) => r * size + column));
  if (random() < 0.4) greed[at(free, 1)] = 0;

  const weight = (chamber: number) => at(greed, chamber) + 1e-6;
  for (let left = chambers.filter((chamber) => chamber === NONE).length; left > 0; left--) {
    // Every way to add a square to a chamber next to it.
    const ways: [cell: number, chamber: number][] = [];
    chambers.forEach((taken, cell) => {
      if (taken !== NONE) return;
      for (const next of neighbours(cell, size)) {
        const chamber = at(chambers, next);
        if (chamber !== NONE && !shaped.has(chamber)) ways.push([cell, chamber]);
      }
    });
    if (ways.length === 0) return undefined;
    let sum = 0;
    for (const [, chamber] of ways) sum += weight(chamber);
    let rest = random() * sum;
    const [cell, chamber] =
      ways.find(([, candidate]) => {
        rest -= weight(candidate);
        return rest <= 0;
      }) ?? at(ways, 0);
    chambers[cell] = chamber;
  }
  return { size, chambers, fixed, shaped };
}

/** How many chambers have a square outside the fog. */
export const chambersInSight = (castle: Castle, fog: ReadonlySet<number>): number =>
  new Set(castle.chambers.filter((_, cell) => !fog.has(cell))).size;

/**
 * A bank of fog: one connected patch over at least one dragon and at least three chambers. It hides no
 * whole chamber and no set piece.
 */
export function rollFog(castle: Castle, dragons: readonly number[], random: Random): number[] | undefined {
  const { size, chambers, fixed } = castle;
  const wanted = 5 + ((random() * (size - 3)) | 0);
  const count = new Set(chambers).size;
  for (let i = 0; i < 12; i++) {
    const first = (random() * size * size) | 0;
    if (fixed.has(first)) continue;
    const fog = [first];
    for (let j = 0; j < 60 && fog.length < wanted; j++) {
      const cell = pick(neighbours(pick(fog, random), size), random);
      if (!fixed.has(cell) && !fog.includes(cell)) fog.push(cell);
    }
    if (
      fog.length === wanted &&
      new Set(fog.map((cell) => at(chambers, cell))).size > 2 &&
      fog.some((cell) => dragons.includes(cell)) &&
      chambersInSight(castle, new Set(fog)) === count
    ) {
      return fog;
    }
  }
  return undefined;
}

/** Whether a square's chamber has other squares, and they stay connected without it. */
export function connectedWithout(castle: Castle, cell: number): boolean {
  const { size, chambers } = castle;
  const chamber = at(chambers, cell);
  const others = range(chambers.length).filter((other) => other !== cell && chambers[other] === chamber);
  const [first] = others;
  if (first === undefined) return false;
  const seen = new Set([first]);
  // A set also visits what is added to it on the way.
  for (const reached of seen) {
    for (const next of neighbours(reached, size)) {
      if (next !== cell && chambers[next] === chamber) seen.add(next);
    }
  }
  return seen.size === others.length;
}

/** Hands one square of a rival solution to a chamber next door, so that the rival stops working. */
export function breakRival(
  castle: Castle,
  dragons: readonly number[],
  rival: readonly number[],
  random: Random,
): boolean {
  const { size, chambers, fixed, shaped } = castle;
  const candidates = shuffle(
    rival.filter((cell) => !dragons.includes(cell)),
    random,
  );
  for (const cell of candidates) {
    if (fixed.has(cell) || !connectedWithout(castle, cell)) continue;
    for (const next of shuffle(neighbours(cell, size), random)) {
      const chamber = at(chambers, next);
      if (chamber === chambers[cell] || shaped.has(chamber)) continue;
      // The rival breaks if it then has two dragons in that chamber.
      if (!rival.some((other) => other !== cell && chambers[other] === chamber)) continue;
      chambers[cell] = chamber;
      return true;
    }
  }
  return false;
}

/**
 * Moves walls one square at a time and keeps the changes that don't lower the score, until the score is
 * Infinity or the tries run out. Pauses after each move.
 */
export function* moveWalls(
  castle: Castle,
  dragons: readonly number[],
  tries: number,
  score: () => number,
  random: Random,
): Generator<undefined, void, void> {
  const { size, chambers, fixed, shaped } = castle;
  let best = score();
  for (let i = 0; i < tries && best < Infinity; i++) {
    const cell = (random() * chambers.length) | 0;
    if (dragons.includes(cell) || fixed.has(cell)) continue;
    const was = at(chambers, cell);
    const options = neighbours(cell, size)
      .map((next) => at(chambers, next))
      .filter((chamber) => chamber !== was && !shaped.has(chamber));
    const [chamber] = shuffle(options, random);
    if (chamber === undefined || !connectedWithout(castle, cell)) continue;
    chambers[cell] = chamber;
    const now = score();
    if (now >= best) best = now;
    else chambers[cell] = was;
    yield;
  }
}
