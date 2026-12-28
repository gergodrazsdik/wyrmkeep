// SPDX-License-Identifier: GPL-3.0-or-later
// The prototype's engine (docs/prototype/src/engine.js), as the reference for the port, and the way
// from its names to this one's.
import { readFileSync } from "node:fs";
import { compileFunction } from "node:vm";
import type { Board, Direction, Flaw, Group, Level, Puzzle, ShapeName, Step, Twist } from "../../src/engine/index.ts";

interface OldGroup {
  kind: "row" | "col" | "room" | "rune" | "owl";
  id: number;
}
interface OldFlaw {
  why: string;
  groups: OldGroup[];
  cell?: number;
}
export interface OldStep {
  tech: string;
  tier: number;
  cells: number[];
  place?: number[];
  out?: number[];
  group?: OldGroup;
  unit?: OldGroup;
  line?: OldGroup;
  lines?: OldGroup[];
  rooms?: OldGroup[];
  by?: "rooms" | "lines";
  spare?: number;
  ways?: number;
  bad?: OldFlaw;
  twin?: number;
  links?: { cell: number; group: OldGroup }[];
}
export interface OldPuzzle {
  n: number;
  level: Level;
  charms: string[];
  solution: number[];
  region: number[];
  runes: { c: number; k: number }[];
  owls: { c: number; dir: Direction }[];
  portals: [number, number][];
  mist?: number[];
  shapes: { name: ShapeName; room: number }[];
}
interface Prototype {
  caster: (level: Level, seed: number, charms?: string[]) => () => OldPuzzle | null;
  solve: (
    p: OldPuzzle,
    maxTier: number,
    keep: true,
  ) => { solved: boolean; tier: number; counts: Record<string, number>; steps: OldStep[]; dragons: number[] };
  solutions: (p: OldPuzzle, limit: number) => number[][];
}

const source = readFileSync(new URL("../../docs/prototype/src/engine.js", import.meta.url), "utf8");
const module: { exports?: Prototype } = {};
const run = compileFunction(source, ["module"]) as (into: typeof module) => void;
run(module);
if (!module.exports) throw new Error("the prototype exports nothing");
export const prototype = module.exports;

const OLD_TWIST: Partial<Record<Twist, string>> = { lanterns: "owls", haunted: "ghost", fog: "mist" };
const NEW_TWIST: Partial<Record<string, Twist>> = { owls: "lanterns", ghost: "haunted", mist: "fog" };
export const oldTwist = (twist: Twist): string => OLD_TWIST[twist] ?? twist;

export function fromPrototype(old: OldPuzzle): Puzzle {
  return {
    size: old.n,
    level: old.level,
    twists: old.charms.map((charm) => NEW_TWIST[charm] ?? (charm as Twist)),
    solution: old.solution,
    chambers: old.region,
    runes: old.runes.map(({ c, k }) => ({ cell: c, count: k })),
    lanterns: old.owls.map(({ c, dir }) => ({ cell: c, direction: dir })),
    portals: old.portals,
    fog: old.mist ?? [],
    shapes: old.shapes.map(({ name, room }) => ({ name, chamber: room })),
  } satisfies Board & Puzzle;
}

/** The first puzzle of a level and seed, with these twists or the seed's own, and how many tries it took. */
export function oldPuzzle(level: Level, seed: number, twists?: readonly Twist[]): [OldPuzzle, attempts: number] {
  const cast = prototype.caster(level, seed, twists?.map(oldTwist));
  for (let attempts = 1; attempts <= 20_000; attempts++) {
    const puzzle = cast();
    if (puzzle) return [puzzle, attempts];
  }
  throw new Error(`no ${level} puzzle for seed ${seed}`);
}

// Both engines' steps in one plain form, so that they can be compared.

const KIND = { row: "row", col: "column", room: "chamber", rune: "rune", owl: "lantern" } as const;
const oldName = (group: OldGroup) => `${KIND[group.kind]} ${group.id}`;
const newName = (group: Group) => `${group.kind} ${group.id}`;

const oldFlaw = (flaw: OldFlaw) => [
  flaw.why === "ghosts" ? "haunted" : flaw.why,
  ...flaw.groups.map(oldName),
  ...(flaw.cell === undefined ? [] : [flaw.cell]),
];
function newFlaw(flaw: Flaw) {
  if (flaw.why === "portal") return [flaw.why, flaw.cell];
  return [flaw.why, ...(flaw.why === "haunted" ? flaw.groups : [flaw.group]).map(newName)];
}

export function plainOld(step: OldStep): unknown {
  const { tier, cells, place = [], out = [], tech } = step;
  const reason = [
    ...[step.group, step.line, step.unit, ...(step.rooms ?? []), ...(step.lines ?? [])]
      .filter((group) => group !== undefined)
      .map(oldName),
    step.by && (step.by === "rooms" ? "chambers" : "lines"),
    step.by && Boolean(step.spare),
    step.ways,
    step.bad && oldFlaw(step.bad),
    step.twin,
    step.links?.map((link) => [link.cell, oldName(link.group)]),
  ];
  return [tech === "owl" ? "lantern" : tech, tier, cells, place, out, ...reason.filter((item) => item !== undefined)];
}

function newReason(step: Step): unknown[] {
  switch (step.technique) {
    case "rune":
      return [newName(step.rune)];
    case "lantern":
      return [newName(step.lantern), newName(step.line)];
    case "twin":
    case "sealed":
      return [];
    case "last":
      return [newName(step.group)];
    case "cross":
      return [newName(step.chamber), newName(step.row), newName(step.column)];
    case "line":
    case "hall":
      return [newName(step.group), newName(step.unit)];
    case "shadow":
      return [newFlaw(step.flaw), step.twin];
    case "pair":
    case "triple":
    case "quad":
      return [...step.chambers.map(newName), ...step.lines.map(newName), step.owners, step.spare];
    case "runeSet":
      return [newName(step.rune), step.ways];
    case "chain1":
    case "chain2":
      return [newFlaw(step.flaw), step.twin, step.links.map((link) => [link.cell, newName(link.group)])];
  }
}

export const plainNew = (step: Step): unknown => [
  step.technique,
  step.tier,
  step.cells,
  step.place,
  step.out,
  ...newReason(step).filter((item) => item !== undefined),
];
