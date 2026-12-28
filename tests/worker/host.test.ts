// SPDX-License-Identifier: GPL-3.0-or-later
// The worker's logic, with a task queue run by hand and a clock that ticks at every reading, so that the
// slices are always the same.
import { describe, expect, it } from "vitest";
import { generate, layoutOf, nextStep, stateOf } from "../../src/engine/index.ts";
import { EngineHost } from "../../src/worker/host.ts";
import type { Position, Response } from "../../src/worker/protocol.ts";

function setup() {
  const posted: Response[] = [];
  const tasks: (() => void)[] = [];
  let clock = 0;
  const host = new EngineHost({
    post: (response) => posted.push(response),
    schedule: (task) => tasks.push(task),
    now: () => clock++,
  });
  const runOne = () => tasks.shift()?.();
  const runAll = () => {
    while (tasks.length > 0) runOne();
  };
  const finished = () => posted.filter((response) => response.kind === "puzzle").map((response) => response.id);
  return { host, posted, tasks, runOne, runAll, finished };
}

const board = generate("apprentice", 3);
const position: Position = { board, dragons: board.solution.slice(0, 2), marks: [] };
const layout = layoutOf(board);
const step = nextStep(layout, stateOf(layout, position.dragons));

describe("the engine's host", () => {
  it("makes generate()'s puzzle in slices and reports each new try once", () => {
    const { host, posted, runAll } = setup();
    host.handle({ id: 7, kind: "generate", level: "adept", seed: 1 });
    runAll();
    const puzzle = generate("adept", 1);
    expect(posted.at(-1)).toEqual({ id: 7, kind: "puzzle", puzzle });
    const tries = posted.flatMap((response) => (response.kind === "progress" ? [response.attempt] : []));
    expect(tries.length).toBeGreaterThan(1);
    expect(tries).toEqual([...new Set(tries)].sort((a, b) => a - b));
    expect(tries.at(-1)).toBeLessThanOrEqual(puzzle.attempts);
  });

  it("answers a hint before a puzzle that waits, and between the slices of one", () => {
    const { host, posted, runOne, finished } = setup();
    host.handle({ id: 1, kind: "generate", level: "archmage", seed: 1 });
    host.handle({ id: 2, kind: "hint", position });
    expect(posted).toEqual([{ id: 2, kind: "hint", step }]);
    runOne();
    host.handle({ id: 3, kind: "hint", position });
    expect(posted.at(-1)).toEqual({ id: 3, kind: "hint", step });
    expect(finished()).toEqual([]);
  });

  it("makes puzzles one after the other", () => {
    const { host, runAll, finished } = setup();
    host.handle({ id: 1, kind: "generate", level: "apprentice", seed: 4 });
    host.handle({ id: 2, kind: "generate", level: "novice", seed: 4 });
    runAll();
    expect(finished()).toEqual([1, 2]);
  });

  it("drops a cancelled puzzle, waiting or under way", () => {
    const { host, posted, tasks, runOne, runAll, finished } = setup();
    for (const id of [1, 2, 3]) host.handle({ id, kind: "generate", level: "adept", seed: id });
    runOne();
    host.handle({ id: 4, kind: "cancel", target: 1 });
    host.handle({ id: 5, kind: "cancel", target: 3 });
    runAll();
    expect(finished()).toEqual([2]);
    expect(posted.filter((response) => response.id > 2)).toEqual([]);
    expect(tasks).toEqual([]);
  });

  it("answers a bad seed with an error and carries on", () => {
    const { host, posted, runAll, finished } = setup();
    host.handle({ id: 1, kind: "generate", level: "novice", seed: -1 });
    host.handle({ id: 2, kind: "generate", level: "novice", seed: 1 });
    runAll();
    expect(posted[0]).toEqual({ id: 1, kind: "error", message: "not a seed: -1" });
    expect(finished()).toEqual([2]);
  });
});
