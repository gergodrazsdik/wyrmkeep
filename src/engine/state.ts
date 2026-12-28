// SPDX-License-Identifier: GPL-3.0-or-later
// What is known about each square while a board is being solved.

import type { Group, Layout } from "./layout";
import { at } from "./list";
import type { Step } from "./step";

export const OPEN = 0;
export const OUT = 1;
export const DRAGON = 2;
/** One of OPEN, OUT and DRAGON per square. */
export type State = Uint8Array;

/** Puts a dragon on a square and rules out what it guards. */
export function place(layout: Layout, state: State, cell: number): void {
  state[cell] = DRAGON;
  for (const guarded of at(layout.guarded, cell)) if (state[guarded] === OPEN) state[guarded] = OUT;
}

/** The state with these dragons placed and these squares ruled out. */
export function stateOf(layout: Layout, dragons: Iterable<number> = [], marks: Iterable<number> = []): State {
  const state = new Uint8Array(layout.area);
  for (const cell of layout.blocked) state[cell] = OUT;
  for (const cell of marks) state[cell] = OUT;
  for (const cell of dragons) place(layout, state, cell);
  return state;
}

export function applyStep(layout: Layout, state: State, step: Step): void {
  for (const cell of step.place) place(layout, state, cell);
  for (const cell of step.out) state[cell] = OUT;
}

export const openIn = (state: State, cells: readonly number[]): number[] =>
  cells.filter((cell) => state[cell] === OPEN);

/** How many of the squares are open, ruled out or dragons. */
export function countIn(
  state: State,
  cells: readonly number[],
  value: typeof OPEN | typeof OUT | typeof DRAGON,
): number {
  let count = 0;
  for (const cell of cells) if (state[cell] === value) count++;
  return count;
}

export const dragonsIn = (state: State, cells: readonly number[]): number => countIn(state, cells, DRAGON);

/** Whether every square of a group is ruled out. */
export function isEmpty(state: State, group: Group): boolean {
  for (const cell of group.cells) if (state[cell] !== OUT) return false;
  return true;
}

/** The haunted chamber's id, once it shows: the one with no square left. */
export function hauntedChamber(layout: Layout, state: State): number | undefined {
  if (!layout.haunted) return undefined;
  return layout.chambers.find((chamber) => isEmpty(state, chamber))?.id;
}
