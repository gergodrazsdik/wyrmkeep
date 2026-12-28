// SPDX-License-Identifier: GPL-3.0-or-later
// The techniques, easiest first. Each returns the first step it finds, or undefined.
//
// The order of the squares and groups they look through decides which step comes first, and so which
// walls the generator moves: a change here can change every seed's puzzle.

import { columnOf, isStraight, rowOf } from "./geometry";
import type { Group, Layout, Line, RuneGroup } from "./layout";
import { at, combinations } from "./list";
import { countIn, DRAGON, dragonsIn, hauntedChamber, isEmpty, OPEN, openIn, OUT, place, type State } from "./state";
import type { Finding, Flaw, Link } from "./step";

export type Finder = (layout: Layout, state: State) => Finding | undefined;

/** The groups that surely hold a dragon and don't show it yet. */
function* waiting(layout: Layout, state: State): Generator<Group> {
  const haunted = hauntedChamber(layout, state);
  for (const group of layout.musts) {
    // While the haunted chamber is hidden, any chamber may be the empty one.
    if (layout.haunted && group.kind === "chamber" && (haunted === undefined || group.id === haunted)) continue;
    if (dragonsIn(state, group.cells) === 0) yield group;
  }
}

/** Runestones that are satisfied, lanterns that light a line, and portals whose twin is known. */
export const readClues: Finder = (layout, state) => {
  for (const rune of layout.runes) {
    const out = openIn(state, rune.cells);
    if (out.length > 0 && dragonsIn(state, rune.cells) === rune.count) {
      return { technique: "rune", rune, cells: [rune.from], place: [], out };
    }
  }
  for (const lantern of layout.lanterns) {
    if (!isStraight(lantern.direction)) continue;
    const line =
      lantern.direction % 4 === 0
        ? at(layout.columns, columnOf(lantern.from, layout.size))
        : at(layout.rows, rowOf(lantern.from, layout.size));
    const out = openIn(state, line.cells).filter((cell) => !lantern.set.has(cell));
    if (out.length > 0) return { technique: "lantern", lantern, line, cells: [lantern.from], place: [], out };
  }
  for (const [portal, twin] of layout.twins) {
    if (state[twin] !== OPEN) continue;
    if (state[portal] === DRAGON) return { technique: "twin", cells: [portal], place: [twin], out: [] };
    if (state[portal] === OUT) return { technique: "sealed", cells: [portal], place: [], out: [twin] };
  }
  return undefined;
};

export const lastSquare: Finder = (layout, state) => {
  for (const group of waiting(layout, state)) {
    const open = openIn(state, group.cells);
    if (open.length === 1) return { technique: "last", group, cells: group.cells, place: open, out: [] };
  }
  return undefined;
};

/**
 * A chamber that owns every free square of a row and of a column has its dragon where they cross:
 * the row's dragon and the column's dragon are both in that chamber, and it has only one.
 */
export const crossroads: Finder = (layout, state) => {
  for (const chamber of layout.chambers) {
    if (countIn(state, chamber.cells, OPEN) < 2) continue;
    const owns = (line: Line) => {
      const open = openIn(state, line.cells);
      return open.length > 0 && dragonsIn(state, line.cells) === 0 && open.every((cell) => chamber.set.has(cell));
    };
    const row = layout.rows.find(owns);
    const column = row && layout.columns.find(owns);
    if (!row || !column) continue;
    const cell = row.id * layout.size + column.id;
    if (state[cell] !== OPEN) continue;
    const cells = [...openIn(state, row.cells), ...openIn(state, column.cells)];
    return { technique: "cross", chamber, row, column, cells, place: [cell], out: [] };
  }
  return undefined;
};

/** Every free square of a group lies in one row, column or chamber, so the rest of that unit is out. */
export const claimedLine: Finder = (layout, state) => {
  for (const group of waiting(layout, state)) {
    const cells = openIn(state, group.cells);
    if (cells.length === 0) continue;
    for (const unit of layout.units) {
      if (unit.kind === group.kind && unit.id === group.id) continue;
      if (!cells.every((cell) => unit.set.has(cell))) continue;
      const out = openIn(state, unit.cells).filter((cell) => !group.set.has(cell));
      if (out.length === 0) continue;
      const hall = unit.kind === "chamber" && (group.kind === "row" || group.kind === "column");
      return { technique: hall ? "hall" : "line", group, unit, cells, place: [], out };
    }
  }
  return undefined;
};

/** What is wrong with a position, if anything shows. */
function flawIn(layout: Layout, state: State): Flaw | undefined {
  if (layout.haunted) {
    const [first, second] = layout.chambers.filter((chamber) => isEmpty(state, chamber));
    if (first && second) return { why: "haunted", groups: [first, second] };
  }
  for (const group of layout.musts) {
    if (!(layout.haunted && group.kind === "chamber") && isEmpty(state, group)) return { why: "empty", group };
  }
  for (const rune of layout.runes) {
    const dragons = dragonsIn(state, rune.cells);
    if (dragons > rune.count) return { why: "over", group: rune };
    if (dragons + countIn(state, rune.cells, OPEN) < rune.count) return { why: "under", group: rune };
  }
  return undefined;
}

interface Trial {
  state: State;
  /** The dragon tried, then those its portals brought. */
  placed: readonly number[];
  flaw: Flaw | undefined;
}

/** Puts a dragon on a square and follows portals only. */
function trial(layout: Layout, before: State, cell: number): Trial {
  const state = before.slice();
  const placed: number[] = [];
  const todo = [cell];
  for (let next = todo.pop(); next !== undefined; next = todo.pop()) {
    if (state[next] === DRAGON) continue;
    if (state[next] === OUT) return { state, placed, flaw: { why: "portal", cell: next } };
    place(layout, state, next);
    placed.push(next);
    const twin = layout.twins.get(next);
    if (twin !== undefined) todo.push(twin);
  }
  for (const [portal, twin] of layout.twins) {
    if (state[portal] !== OUT) continue;
    if (state[twin] === DRAGON) return { state, placed, flaw: { why: "portal", cell: portal } };
    state[twin] = OUT;
  }
  return { state, placed, flaw: flawIn(layout, state) };
}

/** The one group a flaw is about, if there is one. */
const groupOf = (flaw: Flaw): Group | undefined => ("group" in flaw ? flaw.group : undefined);

function groupsOf(flaw: Flaw): readonly Group[] {
  if (flaw.why === "portal") return [];
  return flaw.why === "haunted" ? flaw.groups : [flaw.group];
}

/** Squares where a dragon breaks something at once. Those with the same reason make one step. */
export const fatalSquare: Finder = (layout, state) => {
  let first: { flaw: Flaw; cells: number[]; out: number[] } | undefined;
  for (let cell = 0; cell < layout.area; cell++) {
    if (state[cell] !== OPEN) continue;
    const { flaw, placed } = trial(layout, state, cell);
    if (!flaw) continue;
    const twin = placed[1];
    if (!first) {
      const cells = groupsOf(flaw).flatMap((group) => openIn(state, group.cells));
      if (twin !== undefined || !groupOf(flaw)) {
        return { technique: "shadow", flaw, twin, cells, place: [], out: [cell] };
      }
      first = { flaw, cells, out: [cell] };
    } else if (placed.length === 1 && flaw.why === first.flaw.why && groupOf(flaw) === groupOf(first.flaw)) {
      first.out.push(cell);
    }
  }
  return first && { technique: "shadow", twin: undefined, place: [], ...first };
};

/** A set of small numbers as the bits of one. */
const bits = (numbers: readonly number[]): number => numbers.reduce((set, x) => set | (1 << x), 0);

function bitCount(set: number): number {
  let count = 0;
  for (let rest = set; rest !== 0; rest &= rest - 1) count++;
  return count;
}

/** Stands for the unknown chamber of a square in the fog: above every chamber's id. */
const IN_FOG = 30;

/**
 * k chambers squeezed into k lines own those lines, and k lines covered by k chambers own those
 * chambers. While the haunted chamber is hidden one chamber may be empty, so it takes k + 1 of them.
 */
export function sharedLines(k: number, technique: "pair" | "triple" | "quad"): Finder {
  return (layout, state) => {
    const haunted = hauntedChamber(layout, state);
    const spare = layout.haunted && haunted === undefined;
    const fogHasDragon = dragonsIn(state, layout.fog) > 0;
    const live = layout.homes.filter(
      (home) =>
        home.id !== haunted &&
        dragonsIn(state, at(layout.chambers, home.id).cells) === 0 &&
        !(home.foggy && fogHasDragon),
    );
    const { chamberOf, size } = layout;

    for (const all of [layout.rows, layout.columns]) {
      const free = all.filter((line) => dragonsIn(state, line.cells) === 0);
      if (free.length <= k) continue;
      const lineOf = all === layout.rows ? rowOf : columnOf;
      // Sets of lines and of chambers as bits, because there are many picks to look through.
      const linesOf = live.map((home) => bits(openIn(state, home.cells).map((cell) => lineOf(cell, size))));
      const chambersOf = free.map((line) =>
        bits(openIn(state, line.cells).map((cell) => chamberOf[cell]?.id ?? IN_FOG)),
      );

      for (const picked of combinations(k, free.length)) {
        const lines = picked.map((i) => at(free, i));
        const chosen = bits(lines.map((line) => line.id));

        const inside = live.filter((_, i) => (at(linesOf, i) & ~chosen) === 0);
        if (inside.length === k + (spare ? 1 : 0)) {
          const own = new Set(inside.map((home) => home.id));
          const out = lines
            .flatMap((line) => openIn(state, line.cells))
            .filter((cell) => {
              const chamber = chamberOf[cell];
              return chamber !== undefined && !own.has(chamber.id);
            });
          if (out.length > 0) {
            const cells = inside.flatMap((home) => openIn(state, home.cells));
            return { technique, chambers: inside, lines, owners: "chambers", spare, cells, place: [], out };
          }
        }

        const touched = picked.reduce((all, i) => all | at(chambersOf, i), 0);
        if (bitCount(touched) === k && (touched & bits([IN_FOG])) === 0) {
          const cells = lines.flatMap((line) => openIn(state, line.cells));
          const chambers = [...new Set(cells.map((cell) => chamberOf[cell]))].filter(
            (chamber) => chamber !== undefined,
          );
          const out = chambers
            .flatMap((chamber) => openIn(state, chamber.cells))
            .filter((cell) => (bits([lineOf(cell, size)]) & chosen) === 0);
          if (out.length > 0) {
            return { technique, chambers, lines, owners: "lines", spare: false, cells, place: [], out };
          }
        }
      }
    }
    return undefined;
  };
}

/** Every way the missing dragons fit around a runestone: at least two are missing. */
function waysAround(layout: Layout, state: State, rune: RuneGroup, open: readonly number[]): number[][] {
  const missing = rune.count - dragonsIn(state, rune.cells);
  if (missing < 2 || open.length < missing) return [];
  return combinations(missing, open.length)
    .map((picked) => picked.map((i) => at(open, i)))
    .filter((way) => way.every((a, i) => way.slice(i + 1).every((b) => !at(layout.guards, a).has(b))));
}

/** Squares in every way around a runestone hold a dragon, and squares in none of them don't. */
export const runePatterns: Finder = (layout, state) => {
  for (const rune of layout.runes) {
    const open = openIn(state, rune.cells);
    const ways = waysAround(layout, state, rune, open);
    if (ways.length === 0) continue;
    const sure = open.find((cell) => ways.every((way) => way.includes(cell)));
    if (sure !== undefined) {
      return { technique: "runeSet", rune, ways: ways.length, cells: open, place: [sure], out: [] };
    }
    const out = open.filter((cell) => !ways.some((way) => way.includes(cell)));
    if (out.length > 0) {
      const cells = open.filter((cell) => !out.includes(cell));
      return { technique: "runeSet", rune, ways: ways.length, cells, place: [], out };
    }
  }
  return undefined;
};

/** Follows at most `depth` forced dragons, and returns the way to the first flaw. */
function follow(layout: Layout, state: State, depth: number): { links: Link[]; flaw: Flaw } | undefined {
  const tried = new Set<number>();
  for (const group of waiting(layout, state)) {
    const open = openIn(state, group.cells);
    const [cell] = open;
    if (cell === undefined || open.length > 1 || tried.has(cell)) continue;
    tried.add(cell);
    const link = { cell, group };
    const next = trial(layout, state, cell);
    if (next.flaw) return { links: [link], flaw: next.flaw };
    if (depth > 1) {
      const rest = follow(layout, next.state, depth - 1);
      if (rest) return { links: [link, ...rest.links], flaw: rest.flaw };
    }
  }
  return undefined;
}

/** Suppose a dragon stands here: if the dragons it forces break something, it doesn't. Shortest chain first. */
export function chain(technique: "chain1" | "chain2", from: number, to: number): Finder {
  return (layout, state) => {
    for (let depth = from; depth <= to; depth++) {
      for (let cell = 0; cell < layout.area; cell++) {
        if (state[cell] !== OPEN) continue;
        const start = trial(layout, state, cell);
        if (start.flaw) continue;
        const found = follow(layout, start.state, depth);
        if (!found) continue;
        const cells = found.links.map((link) => link.cell);
        return { technique, ...found, twin: start.placed[1], cells, place: [], out: [cell] };
      }
    }
    return undefined;
  };
}
