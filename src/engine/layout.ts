// SPDX-License-Identifier: GPL-3.0-or-later
// A board prepared for the solver: its groups of squares and which squares each dragon guards.

import { around, columnOf, neighbours, rowOf, ray, reachTable } from "./geometry";
import { at, range } from "./list";
import type { Board, Direction } from "./puzzle";
import type { Twist } from "./rules";

interface Cells {
  id: number;
  cells: readonly number[];
  set: ReadonlySet<number>;
}
export interface Line extends Cells {
  kind: "row" | "column";
}
export interface Chamber extends Cells {
  kind: "chamber";
  /** It borders the fog, so its dragon may stand there: the cells include the fog. */
  foggy: boolean;
}
export interface RuneGroup extends Cells {
  kind: "rune";
  /** The runestone's own square. */
  from: number;
  count: number;
}
export interface LanternGroup extends Cells {
  kind: "lantern";
  /** The lantern's own square. */
  from: number;
  direction: Direction;
}
/** Squares that hold exactly one dragon (a haunted chamber: none). */
export type Unit = Line | Chamber;
export type Group = Unit | RuneGroup | LanternGroup;

export interface Layout {
  size: number;
  /** How many squares there are. */
  area: number;
  rows: readonly Line[];
  columns: readonly Line[];
  /** The chambers' squares in plain sight. */
  chambers: readonly Chamber[];
  /** The chambers again, each with the fog if it borders it: where its dragon can be. */
  homes: readonly Chamber[];
  /** Each square's chamber, undefined in the fog. */
  chamberOf: readonly (Chamber | undefined)[];
  fog: readonly number[];
  units: readonly Unit[];
  /** The squares a dragon on each square rules out. */
  guards: readonly ReadonlySet<number>[];
  /** The same as lists. */
  guarded: readonly (readonly number[])[];
  runes: readonly RuneGroup[];
  lanterns: readonly LanternGroup[];
  /** Each square's portal twin. */
  twins: ReadonlyMap<number, number>;
  haunted: boolean;
  /** Groups that hold at least one dragon (a haunted chamber excepted). */
  musts: readonly Group[];
  /** Squares something else stands on. */
  blocked: readonly number[];
}

/** Portals in the order of their squares, both ways. */
function twinsOf(board: Board): Map<number, number> {
  const pairs = board.portals.flatMap(([a, b]): [number, number][] => [
    [a, b],
    [b, a],
  ]);
  return new Map(pairs.sort(([a], [b]) => a - b));
}

const linesBySize = new Map<number, { rows: readonly Line[]; columns: readonly Line[] }>();

/** The rows and columns are the same on every board of a size, so they are kept. */
function linesOf(size: number) {
  let lines = linesBySize.get(size);
  if (!lines) {
    const make = (kind: Line["kind"], cellOf: (id: number, i: number) => number) =>
      range(size).map((id): Line => {
        const cells = range(size).map((i) => cellOf(id, i));
        return { kind, id, cells, set: new Set(cells) };
      });
    lines = { rows: make("row", (r, c) => r * size + c), columns: make("column", (c, r) => r * size + c) };
    linesBySize.set(size, lines);
  }
  return lines;
}

const openGuardsByReach = new WeakMap<object, readonly ReadonlySet<number>[]>();

/** What a dragon on each square rules out before the chambers count: its reach, its row and its column. */
function openGuards(size: number, twists: readonly Twist[]): readonly ReadonlySet<number>[] {
  const reach = reachTable(size, twists);
  let guards = openGuardsByReach.get(reach);
  if (!guards) {
    const { rows, columns } = linesOf(size);
    guards = reach.map((reached, cell) => {
      const lines = [...at(rows, rowOf(cell, size)).cells, ...at(columns, columnOf(cell, size)).cells];
      return new Set([...reached, ...lines].filter((other) => other !== cell));
    });
    openGuardsByReach.set(reach, guards);
  }
  return guards;
}

/** The generator prepares a board for every wall it moves, so this uses plain loops where it matters. */
export function layoutOf(board: Board): Layout {
  const { size } = board;
  const area = size * size;
  const { rows, columns } = linesOf(size);

  const visible: number[][] = range(Math.max(...board.chambers) + 1).map(() => []);
  const inFog = new Set(board.fog);
  for (let cell = 0; cell < area; cell++) if (!inFog.has(cell)) at(visible, at(board.chambers, cell)).push(cell);
  const chamber = (id: number, cells: readonly number[], foggy: boolean): Chamber => ({
    kind: "chamber",
    id,
    cells,
    set: new Set(cells),
    foggy,
  });
  const chambers = visible.map((cells, id) => chamber(id, cells, false));
  const chamberOf = range(area).map((cell) => (inFog.has(cell) ? undefined : at(chambers, at(board.chambers, cell))));
  // A square in the fog could belong to any chamber that borders it.
  const borders = new Set(board.fog.flatMap((cell) => neighbours(cell, size)).map((cell) => chamberOf[cell]));
  const homes = chambers.map((c) => (borders.has(c) ? chamber(c.id, [...c.cells, ...board.fog], true) : c));

  const guards = openGuards(size, board.twists).map((open, cell) => {
    const guarded = new Set(open);
    const own = chamberOf[cell];
    if (own) for (const other of own.cells) if (other !== cell) guarded.add(other);
    return guarded;
  });

  const runes = board.runes.map(({ cell, count }, id): RuneGroup => {
    const cells = around(cell, size);
    return { kind: "rune", id, cells, set: new Set(cells), from: cell, count };
  });
  const lanterns = board.lanterns.map(({ cell, direction }, id): LanternGroup => {
    const cells = ray(cell, direction, size);
    return { kind: "lantern", id, cells, set: new Set(cells), from: cell, direction };
  });

  return {
    size,
    area,
    rows,
    columns,
    chambers,
    homes,
    chamberOf,
    fog: board.fog,
    units: [...chambers, ...rows, ...columns],
    guards,
    guarded: guards.map((set) => [...set]),
    runes,
    lanterns,
    twins: twinsOf(board),
    haunted: board.twists.includes("haunted"),
    musts: [...homes, ...rows, ...columns, ...runes.filter((rune) => rune.count > 0), ...lanterns],
    blocked: [...runes, ...lanterns].map((group) => group.from),
  };
}
