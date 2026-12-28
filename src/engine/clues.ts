// SPDX-License-Identifier: GPL-3.0-or-later
// The generator's clues: runestones, lanterns and portals that tell the truth about a solution.

import { around, columnOf, ray, reachTable, rowOf } from "./geometry";
import { at } from "./list";
import type { Board, Direction } from "./puzzle";
import { pick, shuffle, type Random } from "./random";
import type { Twist } from "./rules";

/** The twists that put clues on the board. */
export type ClueKind = Extract<Twist, "lanterns" | "runes" | "portals">;
export const isClueKind = (twist: Twist): twist is ClueKind =>
  twist === "lanterns" || twist === "runes" || twist === "portals";

/** The most clues of a kind on a board. */
export const MOST_CLUES: Record<ClueKind, number> = { lanterns: 6, runes: 6, portals: 4 };

export type Clue =
  | { kind: "runes"; cell: number; count: number }
  | { kind: "lanterns"; cell: number; direction: Direction }
  | { kind: "portals"; cells: readonly [number, number] };

const DIRECTIONS: readonly Direction[] = [0, 1, 2, 3, 4, 5, 6, 7];

/** The board with these clues on it and no others. */
export function withClues(board: Board, clues: readonly Clue[]): Board {
  return {
    ...board,
    runes: clues.flatMap((clue) => (clue.kind === "runes" ? [{ cell: clue.cell, count: clue.count }] : [])),
    lanterns: clues.flatMap((clue) =>
      clue.kind === "lanterns" ? [{ cell: clue.cell, direction: clue.direction }] : [],
    ),
    portals: clues.flatMap((clue) => (clue.kind === "portals" ? [clue.cells] : [])),
  };
}

/** A random clue that holds for these dragons, or undefined if this draw gave none. */
export function truthfulClue(
  board: Board,
  dragons: readonly number[],
  kind: ClueKind,
  random: Random,
): Clue | undefined {
  const { size, chambers, twists } = board;
  const used = new Set([
    ...board.fog,
    ...[...board.runes, ...board.lanterns].map((clue) => clue.cell),
    ...board.portals.flat(),
  ]);
  const emptySquare = (): number | undefined => {
    for (let i = 0; i < 40; i++) {
      const cell = (random() * (size * size)) | 0;
      if (!used.has(cell) && !dragons.includes(cell)) return cell;
    }
    return undefined;
  };

  if (kind === "portals") {
    // Two dragons, or two empty squares that could both have held one.
    const free = dragons.filter((cell) => !used.has(cell));
    if (random() < 0.5 && free.length > 1) {
      shuffle(free, random);
      return { kind, cells: [at(free, 0), at(free, 1)] };
    }
    const a = emptySquare();
    const b = emptySquare();
    if (a === undefined || b === undefined || a === b) return undefined;
    const exclusive =
      columnOf(a, size) === columnOf(b, size) ||
      rowOf(a, size) === rowOf(b, size) ||
      chambers[a] === chambers[b] ||
      at(reachTable(size, twists), a).includes(b);
    return exclusive ? undefined : { kind, cells: [a, b] };
  }

  const cell = emptySquare();
  if (cell === undefined) return undefined;
  if (kind === "runes") {
    const count = around(cell, size).filter((other) => dragons.includes(other)).length;
    // A zero says a lot at once, so most of them are dropped.
    return count === 0 && random() < 0.6 ? undefined : { kind, cell, count };
  }
  const directions = DIRECTIONS.filter((direction) =>
    ray(cell, direction, size).some((other) => dragons.includes(other)),
  );
  return directions.length > 0 ? { kind, cell, direction: pick(directions, random) } : undefined;
}

/** Drops every clue that `enough` can do without, but keeps one of each kind. */
export function pruneClues(
  clues: readonly Clue[],
  kinds: readonly ClueKind[],
  enough: (clues: readonly Clue[]) => boolean,
  random: Random,
): Clue[] {
  let kept = [...clues];
  for (const kind of shuffle([...kinds], random)) {
    const ofKind = clues.filter((clue) => clue.kind === kind);
    for (const clue of shuffle(ofKind, random)) {
      const rest = kept.filter((other) => other !== clue);
      if (rest.some((other) => other.kind === kind) && enough(rest)) kept = rest;
    }
  }
  return kept;
}
