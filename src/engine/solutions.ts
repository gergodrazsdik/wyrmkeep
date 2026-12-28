// SPDX-License-Identifier: GPL-3.0-or-later
// Brute force: every way to place the dragons, up to a limit. It shapes and double-checks puzzles; it
// never grades them.

import { layoutOf, type Layout } from "./layout";
import { at, range } from "./list";
import type { Board } from "./puzzle";
import { shuffle, type Random } from "./random";

/** Whether a full set of dragons agrees with the clues and the chambers around the fog. */
function agrees(layout: Layout, dragons: readonly number[]): boolean {
  return (
    layout.runes.every((rune) => dragons.filter((cell) => rune.set.has(cell)).length === rune.count) &&
    layout.lanterns.every((lantern) => dragons.some((cell) => lantern.set.has(cell))) &&
    dragons.every((cell) => {
      const twin = layout.twins.get(cell);
      return twin === undefined || dragons.includes(twin);
    }) &&
    // Without fog every chamber gets its dragon by itself: as many chambers as rows, one each at most.
    (layout.fog.length === 0 || layout.homes.every((home) => dragons.some((cell) => home.set.has(cell))))
  );
}

/** Up to `limit` solutions, each with one square per row. With `random`, in a random order. */
export function solutions(board: Board, limit = 2, random?: Random): number[][] {
  const layout = layoutOf(board);
  const { size } = layout;
  const blocked = new Set(layout.blocked);
  const found: number[][] = [];
  const dragons: number[] = [];
  const fillFrom = (row: number): void => {
    if (row === size) {
      if (agrees(layout, dragons)) found.push([...dragons]);
      return;
    }
    const columns = range(size);
    if (random) shuffle(columns, random);
    for (const column of columns) {
      const cell = row * size + column;
      if (blocked.has(cell) || dragons.some((dragon) => at(layout.guards, dragon).has(cell))) continue;
      dragons.push(cell);
      fillFrom(row + 1);
      dragons.pop();
      if (found.length >= limit) return;
    }
  };
  fillFrom(0);
  return found;
}
