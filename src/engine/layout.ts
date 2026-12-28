// SPDX-License-Identifier: GPL-3.0-or-later
// A board prepared for the solver: its groups of squares and which squares each dragon guards.

import { around, columnOf, neighbours, rowOf, ray, reachTable } from "./geometry";
import { at, range } from "./list";
import type { Board, Direction } from "./puzzle";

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

export function layoutOf(board: Board): Layout {
  const { size } = board;
  const area = size * size;
  const fog = new Set(board.fog);
  /** The square's chamber, as far as the player can see. */
  const seen = (cell: number) => (fog.has(cell) ? undefined : at(board.chambers, cell));

  const line = (kind: Line["kind"], id: number, cells: number[]): Line => ({ kind, id, cells, set: new Set(cells) });
  const rows = range(size).map((r) =>
    line(
      "row",
      r,
      range(size).map((c) => r * size + c),
    ),
  );
  const columns = range(size).map((c) =>
    line(
      "column",
      c,
      range(size).map((r) => r * size + c),
    ),
  );

  const chamber = (id: number, cells: readonly number[], foggy: boolean): Chamber => ({
    kind: "chamber",
    id,
    cells,
    set: new Set(cells),
    foggy,
  });
  const chambers = range(Math.max(...board.chambers) + 1).map((id) =>
    chamber(
      id,
      range(area).filter((cell) => seen(cell) === id),
      false,
    ),
  );
  // A square in the fog could belong to any chamber that borders it.
  const borders = new Set([...fog].flatMap((cell) => neighbours(cell, size)).map(seen));
  const homes = chambers.map((c) => (borders.has(c.id) ? chamber(c.id, [...c.cells, ...fog], true) : c));

  const reach = reachTable(size, board.twists);
  const guards = range(area).map((cell) => {
    const guarded = new Set([
      ...at(reach, cell),
      ...at(rows, rowOf(cell, size)).cells,
      ...at(columns, columnOf(cell, size)).cells,
    ]);
    const id = seen(cell);
    if (id !== undefined) for (const other of at(chambers, id).cells) guarded.add(other);
    guarded.delete(cell);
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
    chamberOf: range(area).map((cell) => chambers.find((c) => c.set.has(cell))),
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
