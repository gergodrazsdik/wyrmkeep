// SPDX-License-Identifier: GPL-3.0-or-later
// The game in progress to and from its stored form (src/storage). The puzzle is stored whole. A
// position is one character per square: "." empty, "x" ruled out, "D" a dragon.

import { layoutOf, SHAPE_NAMES, TWISTS, type Direction, type Generated } from "../engine";
import { isFields, isInt, type Fields, type SavedGame } from "../storage";
import { isLevel } from "./link";
import { contentOf, type Content, type Position } from "./position";

/** Undo steps kept in the saved game: about 4 KB. */
export const SAVED_HISTORY = 50;

const CODE: Record<Content, string> = { empty: ".", mark: "x", dragon: "D" };

export const encodePosition = (position: Position, size: number): string =>
  Array.from({ length: size * size }, (_, cell) => CODE[contentOf(position, cell)]).join("");

/** The position, or undefined if it doesn't fit the board. */
export function decodePosition(code: string, size: number, blocked: readonly number[]): Position | undefined {
  if (code.length !== size * size || /[^.xD]/.test(code)) return undefined;
  const cells = [...Array(code.length).keys()];
  const dragons = cells.filter((cell) => code.charAt(cell) === CODE.dragon);
  const marks = cells.filter((cell) => code.charAt(cell) === CODE.mark);
  return blocked.some((cell) => code.charAt(cell) !== CODE.empty) ? undefined : { dragons, marks };
}

/** Every item read, or undefined if the value isn't a list or one of them is bad. */
function listOf<T>(value: unknown, read: (item: unknown) => T | undefined): T[] | undefined {
  if (!Array.isArray(value)) return undefined;
  const items = value.map(read);
  return items.every((item): item is NonNullable<typeof item> => item !== undefined) ? items : undefined;
}

const oneOf =
  <T>(all: readonly T[]) =>
  (value: unknown): T | undefined =>
    all.find((each) => each === value);

const DIRECTIONS: readonly Direction[] = [0, 1, 2, 3, 4, 5, 6, 7];

/** The puzzle, or undefined if what was stored isn't one. */
export function puzzleOf(f: Fields): Generated | undefined {
  const { level, size, seed, version, attempts } = f;
  if (!isLevel(level) || !isInt(size, 4, 12) || !isInt(seed) || !isInt(version, 1) || !isInt(attempts, 1)) {
    return undefined;
  }
  const cell = (value: unknown) => (isInt(value, 0, size * size - 1) ? value : undefined);
  const chamber = (value: unknown) => (isInt(value, 0, size) ? value : undefined);
  const twists = listOf(f.twists, oneOf(TWISTS));
  const chambers = listOf(f.chambers, chamber);
  const fog = listOf(f.fog, cell);
  const solution = listOf(f.solution, cell);
  const runes = listOf(f.runes, (value) => {
    if (!isFields(value) || !isInt(value.count, 0, 8)) return undefined;
    const at = cell(value.cell);
    return at === undefined ? undefined : { cell: at, count: value.count };
  });
  const lanterns = listOf(f.lanterns, (value) => {
    if (!isFields(value)) return undefined;
    const at = cell(value.cell);
    const direction = oneOf(DIRECTIONS)(value.direction);
    return at === undefined || direction === undefined ? undefined : { cell: at, direction };
  });
  const portals = listOf(f.portals, (value) => {
    const [a, b, ...more] = listOf(value, cell) ?? [];
    return a === undefined || b === undefined || more.length > 0 ? undefined : ([a, b] as const);
  });
  const shapes = listOf(f.shapes, (value) => {
    if (!isFields(value)) return undefined;
    const name = oneOf(SHAPE_NAMES)(value.name);
    const of = chamber(value.chamber);
    return name === undefined || of === undefined ? undefined : { name, chamber: of };
  });
  if (!twists || !chambers || !fog || !solution || !runes || !lanterns || !portals || !shapes) return undefined;
  if (chambers.length !== size * size || solution.length !== size) return undefined;
  return {
    ...{ level, size, seed, version, attempts },
    ...{ twists, chambers, fog, solution, runes, lanterns, portals, shapes },
  };
}

/** The game to resume. */
export interface Restored {
  readonly puzzle: Generated;
  readonly position: Position;
  readonly history: readonly Position[];
  readonly hints: number;
  readonly elapsed: number;
}

/** The stored game, or undefined if it doesn't make sense: then the game starts afresh. */
export function restore(saved: SavedGame): Restored | undefined {
  const puzzle = puzzleOf(saved.puzzle);
  if (!puzzle) return undefined;
  const { blocked } = layoutOf(puzzle);
  const read = (code: unknown) => (typeof code === "string" ? decodePosition(code, puzzle.size, blocked) : undefined);
  const position = read(saved.position);
  const history = listOf(saved.history, read);
  if (!position || !history) return undefined;
  return { puzzle, position, history, hints: saved.hints, elapsed: saved.elapsed };
}

export function toSaved({ puzzle, position, history, hints, elapsed }: Restored): SavedGame {
  const code = (each: Position) => encodePosition(each, puzzle.size);
  return {
    puzzle: { ...puzzle },
    position: code(position),
    history: history.slice(-SAVED_HISTORY).map(code),
    elapsed,
    hints,
  };
}
