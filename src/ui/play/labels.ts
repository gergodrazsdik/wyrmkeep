// SPDX-License-Identifier: GPL-3.0-or-later
// What a screen reader says for a square: "B4, Ruby chamber, portal 1, guarded".

import type { Play } from "../../game/play.svelte";
import { squareName } from "../../i18n/hints";
import { fill, type Catalogue } from "../../i18n/messages";

/** What stands on a square besides the player's marks. */
export type Clue =
  | { kind: "rune"; count: number }
  | { kind: "lantern"; direction: 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 }
  | { kind: "portal"; number: number };

/** The puzzle's clues by square. */
export function cluesOf({ puzzle }: Play): ReadonlyMap<number, Clue> {
  return new Map<number, Clue>([
    ...puzzle.runes.map(({ cell, count }): [number, Clue] => [cell, { kind: "rune", count }]),
    ...puzzle.lanterns.map(({ cell, direction }): [number, Clue] => [cell, { kind: "lantern", direction }]),
    ...puzzle.portals.flatMap((pair, i) =>
      pair.map((cell): [number, Clue] => [cell, { kind: "portal", number: i + 1 }]),
    ),
  ]);
}

/** Whether fog still hides a square. It lifts when the puzzle is solved. */
export const inFog = (play: Play, cell: number): boolean => !play.solved && play.puzzle.fog.includes(cell);

function clueLabel(clue: Clue, m: Catalogue): string {
  switch (clue.kind) {
    case "rune":
      return fill(m["square.rune"], { count: clue.count });
    case "lantern":
      return fill(m["square.lantern"], { direction: m[`direction.${clue.direction}`] });
    case "portal":
      return fill(m["square.portal"], { number: clue.number });
  }
}

export function squareLabel(play: Play, cell: number, clue: Clue | undefined, dots: boolean, m: Catalogue): string {
  const { puzzle, colours } = play;
  const chamber = puzzle.chambers[cell] ?? 0;
  const content = play.contentOf(cell);
  const blocked = play.isBlocked(cell);
  const parts = [
    squareName(cell, puzzle.size),
    inFog(play, cell)
      ? m["square.fog"]
      : fill(m["square.chamber"], { colour: m[`colour.${colours[chamber] ?? "pearl"}`] }),
  ];
  if (clue) parts.push(clueLabel(clue, m));
  if (play.solved && chamber === play.haunted) parts.push(m["square.haunted"]);
  if (content !== "empty") parts.push(m[`square.${content}`]);
  else if (!blocked) parts.push(dots && play.guarded.has(cell) ? m["square.guarded"] : m["square.empty"]);
  if (play.clashing.has(cell)) parts.push(m["square.clash"]);
  if (play.checked?.wrong.includes(cell)) parts.push(m["square.wrong"]);
  return parts.join(", ");
}
