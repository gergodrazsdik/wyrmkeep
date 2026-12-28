// SPDX-License-Identifier: GPL-3.0-or-later
// Where the player stands: the dragons placed and the squares ruled out. Immutable: each move returns
// a new position, or the same one if nothing changed, so undo keeps the old ones.

import type { Layout, Puzzle } from "../engine";

export interface Position {
  readonly dragons: readonly number[];
  readonly marks: readonly number[];
}

export type Content = "empty" | "mark" | "dragon";

export const START: Position = { dragons: [], marks: [] };

export const contentOf = ({ dragons, marks }: Position, cell: number): Content =>
  dragons.includes(cell) ? "dragon" : marks.includes(cell) ? "mark" : "empty";

/** The position with this on the square. */
export function put(position: Position, cell: number, content: Content): Position {
  if (contentOf(position, cell) === content) return position;
  const dragons = position.dragons.filter((other) => other !== cell);
  const marks = position.marks.filter((other) => other !== cell);
  if (content === "dragon") dragons.push(cell);
  if (content === "mark") marks.push(cell);
  return { dragons, marks };
}

/** What a tap turns a square's content into. */
export const AFTER_TAP: Record<Content, Content> = { empty: "mark", mark: "dragon", dragon: "empty" };

/** The squares the dragons on the board guard. */
export const guardedSquares = (layout: Layout, { dragons }: Position): Set<number> =>
  new Set(dragons.flatMap((cell) => layout.guarded[cell] ?? []));

/** What breaks a rule in plain sight: dragons that guard each other, and runestones with too many around them. */
export function clashes(layout: Layout, { dragons }: Position): Set<number> {
  const clashing = new Set(dragons.filter((cell) => dragons.some((other) => layout.guards[other]?.has(cell))));
  for (const rune of layout.runes) {
    if (dragons.filter((cell) => rune.set.has(cell)).length > rune.count) clashing.add(rune.from);
  }
  return clashing;
}

/** The dragons and marks that the solution contradicts. */
export const mistakes = ({ solution }: Puzzle, { dragons, marks }: Position): number[] => [
  ...dragons.filter((cell) => !solution.includes(cell)),
  ...marks.filter((cell) => solution.includes(cell)),
];

export const isSolved = ({ solution }: Puzzle, { dragons }: Position): boolean =>
  dragons.length === solution.length && solution.every((cell) => dragons.includes(cell));

/** The chamber without a dragon, if there is one. Known to the player once the puzzle is solved. */
export function hauntedIn({ twists, chambers, solution }: Puzzle): number | undefined {
  if (!twists.includes("haunted")) return undefined;
  const lived = new Set(solution.map((cell) => chambers[cell]));
  return chambers.find((chamber) => !lived.has(chamber));
}
