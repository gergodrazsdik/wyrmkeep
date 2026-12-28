// SPDX-License-Identifier: GPL-3.0-or-later
// One try at a puzzle: place the dragons, build chambers round them, repair until one solution is left,
// then let the solver judge it. The order of the random draws is part of the format: changing it changes
// every seed's puzzle.

import { breakRival, chambersInSight, growChambers, moveWalls, rollFog } from "./chambers";
import { isClueKind, MOST_CLUES, pruneClues, truthfulClue, withClues, type Clue } from "./clues";
import { reachTable } from "./geometry";
import { layoutOf } from "./layout";
import { at, range } from "./list";
import type { Board, Puzzle } from "./puzzle";
import { pick, shuffle, type Random } from "./random";
import { boardSize, LEVEL_RULE, TECHNIQUE_TIER, TWIST_KIND, type Level, type Technique, type Twist } from "./rules";
import { stamp, type Stamped } from "./shapes";
import { solutions } from "./solutions";
import { solve, type Solution } from "./solver";
import { openIn, stateOf } from "./state";

/** Dragons that don't threaten each other, one per row, whatever the chambers. */
function randomDragons(size: number, twists: readonly Twist[], random: Random): number[] | undefined {
  const reach = reachTable(size, twists);
  const dragons: number[] = [];
  const fillFrom = (row: number): boolean => {
    if (row === size) return true;
    for (const column of shuffle(range(size), random)) {
      const cell = row * size + column;
      if (dragons.some((dragon) => dragon % size === column || at(reach, dragon).includes(cell))) continue;
      dragons.push(cell);
      if (fillFrom(row + 1)) return true;
      dragons.pop();
    }
    return false;
  };
  return fillFrom(0) ? dragons : undefined;
}

/** What a step of each tier (the index) adds to a puzzle's score while its walls move. */
const TIER_WEIGHT = [0, 0, 1, 4, 12, 60, 400] as const;

function meetsLevel(level: Level, { solved, tier, counts }: Solution): boolean {
  const { floor, manyChains } = LEVEL_RULE[level];
  return solved && (tier >= floor || (manyChains !== undefined && (counts.chain1 ?? 0) >= manyChains));
}

/** How hard a puzzle is on the way to its level: Infinity once it's there, -1 if it can't be solved. */
function scoreOf(level: Level, solution: Solution): number {
  if (!solution.solved) return -1;
  if (meetsLevel(level, solution)) return Infinity;
  let score = 0;
  for (const [technique, count] of Object.entries(solution.counts)) {
    score += TIER_WEIGHT[TECHNIQUE_TIER[technique as Technique]] * count;
  }
  return score;
}

/**
 * Gives undefined when the try is too easy, too hard, or has a twist that turned out not to matter. One
 * try can take a second on a phone, so it pauses often: whoever runs it can do something else meanwhile.
 */
export function* attempt(
  level: Level,
  twists: readonly Twist[],
  random: Random,
): Generator<undefined, Puzzle | undefined, void> {
  const { floor, ceiling } = LEVEL_RULE[level];
  const size = boardSize(level, twists);
  const dragons = randomDragons(size, twists, random);
  if (!dragons) return undefined;

  // A chamber grows from every dragon, and the haunted one from an empty square.
  const seeds = [...dragons];
  if (twists.includes("haunted")) {
    seeds.push(
      pick(
        range(size * size).filter((cell) => !dragons.includes(cell)),
        random,
      ),
    );
  }
  const shapes: Stamped[] = [];
  const taken = new Set<number>();
  const wantedShapes = random() < 0.5 ? (random() < 0.3 ? 2 : 1) : 0;
  for (let i = 0; i < wantedShapes; i++) {
    const shape = stamp(size, seeds, taken, random);
    if (!shape) continue;
    shapes.push(shape);
    for (const cell of shape.cells) taken.add(cell);
  }
  const castle = growChambers(size, seeds, shapes, random);
  if (!castle) return undefined;
  const fog = twists.includes("fog") ? rollFog(castle, dragons, random) : [];
  if (!fog) return undefined;

  // The bare board shares its chambers with the castle, so it follows the walls as they move.
  const bare: Board = { size, twists, chambers: castle.chambers, runes: [], lanterns: [], portals: [], fog };
  const kinds = twists.filter(isClueKind);
  let clues: Clue[] = [];
  const board = () => withClues(bare, clues);
  const rivalSolution = () =>
    solutions(board(), 2, random).find((found) => found.some((cell, row) => cell !== dragons[row]));
  const solvable = (some: readonly Clue[]) => solve(withClues(bare, some), ceiling).solved;
  /** On the empty board, the clue alone lets the simplest steps place a dragon. */
  const givesAway = (clue: Clue) => {
    const simplest = level === "novice" ? 1 : 2;
    const without = solve(bare, simplest).dragons;
    return solve(withClues(bare, [clue]), simplest).dragons.some((cell) => !without.includes(cell));
  };

  // Move walls until one solution is left. Clues need something to do, so with them this stops early.
  const repairs = kinds.length > 0 ? (random() * size * 1.5) | 0 : 70;
  let rival = rivalSolution();
  for (let i = 0; rival && i < repairs; i++) {
    yield;
    if (!breakRival(castle, dragons, rival, random)) break;
    rival = rivalSolution();
  }

  if (kinds.length === 0) {
    if (rival) return undefined;
  } else {
    if (!rival) return undefined;
    let done = false;
    for (let i = 0; i < 40 && !done; i++) {
      yield;
      const kind = at(kinds, i % kinds.length);
      if (clues.filter((clue) => clue.kind === kind).length >= MOST_CLUES[kind]) continue;
      const clue = truthfulClue(board(), dragons, kind, random);
      if (!clue || givesAway(clue)) continue;
      clues.push(clue);
      if (rival) {
        const next = rivalSolution();
        // Half the time, a clue that leaves a lot of solutions goes again.
        if (next && kind !== "portals" && random() < 0.5 && solutions(board(), 60).length > 50) clues.pop();
        rival = next;
      }
      done = !rival && solvable(clues);
    }
    if (!done) return undefined;
    clues = pruneClues(clues, kinds, solvable, random);
    if (clues.some(givesAway)) return undefined;
  }

  // The upper levels get their hard steps by moving walls, which can make a clue pointless.
  if (floor > 3) {
    const score = () => scoreOf(level, solve(board(), ceiling));
    yield* moveWalls(castle, dragons, floor > 5 ? 320 : 160, score, random);
    clues = pruneClues(clues, kinds, solvable, random);
  }

  yield;
  const finished = board();
  const solution = solve(finished, ceiling);
  if (!meetsLevel(level, solution)) return undefined;
  if (clues.some(givesAway)) return undefined;
  // Every twist has to matter: without it there is more than one solution.
  const without = (twist: Twist): Board =>
    isClueKind(twist)
      ? withClues(
          bare,
          clues.filter((clue) => clue.kind !== twist),
        )
      : { ...finished, twists: twists.filter((other) => other !== twist) };
  const checked = twists.filter((twist) => TWIST_KIND[twist] === "clue" || TWIST_KIND[twist] === "reach");
  if (checked.some((twist) => solutions(without(twist), 2).length < 2)) return undefined;
  // Variety: several kinds of reasoning, and above Novice no board that mostly falls to the simplest steps.
  if (floor > 1) {
    if (Object.keys(solution.counts).length < (floor > 3 ? 5 : 4)) return undefined;
    if (solve(finished, 2).dragons.length > size / 2) return undefined;
  }
  // The walls have moved since the fog rolled in: every chamber must still show.
  if (fog.length > 0 && chambersInSight(castle, new Set(fog)) < seeds.length) return undefined;
  // Clues can block each other's view.
  const layout = layoutOf(finished);
  const start = stateOf(layout);
  if (layout.lanterns.some((lantern) => openIn(start, lantern.cells).length < 2)) return undefined;

  // New numbers, so that the haunted chamber isn't always the last one.
  const numbers = shuffle(range(seeds.length), random);
  return {
    ...finished,
    level,
    solution: dragons,
    chambers: castle.chambers.map((chamber) => at(numbers, chamber)),
    shapes: shapes.map(({ name, chamber }) => ({ name, chamber: at(numbers, chamber) })),
  };
}
