// SPDX-License-Identifier: GPL-3.0-or-later
import { describe, expect, it } from "vitest";
import { generate, layoutOf, nextStep, stateOf } from "../../src/engine/index.ts";
import { HISTORY_LIMIT, Play, type AskHint } from "../../src/game/play.svelte.ts";

const puzzle = generate("novice", 0, []);
const { solution, size } = puzzle;
const engine: AskHint = ({ board, dragons, marks }) => {
  const layout = layoutOf(board);
  return Promise.resolve(nextStep(layout, stateOf(layout, dragons, marks)));
};
/** A square without a dragon in the solution. */
const wrong = [...Array(size * size).keys()].find((cell) => !solution.includes(cell)) ?? 0;
const solve = (play: Play) => {
  for (const cell of solution) play.toggle(cell, "dragon");
};

describe("a move", () => {
  it("taps through ruled out, dragon and empty", () => {
    const play = new Play(puzzle);
    const seen = [1, 2, 3].map(() => (play.tap(3), play.contentOf(3)));
    expect(seen).toEqual(["mark", "dragon", "empty"]);
    expect(play.history).toHaveLength(3);
  });

  it("can put a mark or a dragon at once, and take it off", () => {
    const play = new Play(puzzle);
    play.toggle(3, "dragon");
    expect(play.contentOf(3)).toBe("dragon");
    play.toggle(3, "mark");
    expect(play.contentOf(3)).toBe("mark");
    play.toggle(3, "mark");
    expect(play.contentOf(3)).toBe("empty");
  });

  it("does nothing on a runestone or a lantern", () => {
    const stones = generate("novice", 1, ["runes"]);
    const play = new Play(stones);
    const stone = stones.runes[0]?.cell ?? -1;
    play.tap(stone);
    play.toggle(stone, "dragon");
    expect(play.history).toEqual([]);
  });

  it("is undone, back to the start", () => {
    const play = new Play(puzzle);
    play.tap(3);
    play.tap(4);
    play.undo();
    expect(play.position).toEqual({ dragons: [], marks: [3] });
    play.undo();
    play.undo();
    expect(play.position).toEqual({ dragons: [], marks: [] });
  });

  it("keeps a limited history", () => {
    const play = new Play(puzzle);
    for (let i = 0; i < HISTORY_LIMIT + 5; i++) play.tap(3);
    expect(play.history).toHaveLength(HISTORY_LIMIT);
  });
});

describe("a stroke", () => {
  it("rules out the empty squares it crosses, as one move", () => {
    const play = new Play(puzzle);
    play.toggle(2, "dragon");
    play.press(0);
    for (const cell of [0, 1, 2, 3]) play.drag(cell);
    play.release(3);
    expect(play.position).toEqual({ dragons: [2], marks: [0, 1, 3] });
    play.undo();
    expect(play.position).toEqual({ dragons: [2], marks: [] });
  });

  it("clears marks when it begins on one", () => {
    const play = new Play(puzzle);
    for (const cell of [0, 1]) play.toggle(cell, "mark");
    play.press(0);
    for (const cell of [1, 2]) play.drag(cell);
    play.release(2);
    expect(play.position.marks).toEqual([]);
  });

  it("is a tap if it stays on its square, and nothing if it ends elsewhere", () => {
    const play = new Play(puzzle);
    play.press(3);
    play.drag(3);
    play.release(3);
    expect(play.contentOf(3)).toBe("mark");
    play.press(5);
    play.release();
    expect(play.contentOf(5)).toBe("empty");
  });
});

describe("clashes", () => {
  it("are dragons that guard each other", () => {
    const play = new Play(puzzle);
    for (const cell of [0, 1]) play.toggle(cell, "dragon");
    const { guarded, position } = play;
    const apart = solution.find((cell) => !guarded.has(cell) && !position.dragons.includes(cell));
    play.toggle(apart ?? 0, "dragon");
    expect(play.position.dragons).toHaveLength(3);
    expect([...play.clashing]).toEqual([0, 1]);
    expect(play.guarded.has(2)).toBe(true);
  });

  it("are runestones with too many dragons around them", () => {
    const stones = { ...generate("novice", 1, ["runes"]), runes: [{ cell: 8, count: 0 }] };
    const play = new Play(stones);
    play.toggle(0, "dragon");
    expect([...play.clashing]).toEqual([8]);
  });
});

describe("the end", () => {
  it("comes with the last right dragon, and then nothing moves", () => {
    const play = new Play(puzzle);
    solve(play);
    expect(play.solved).toBe(true);
    play.tap(wrong);
    play.press(wrong);
    play.release(wrong);
    expect(play.position.dragons).toEqual(solution);
  });

  it("doesn't come with every dragon out but one of them wrong", () => {
    const play = new Play(puzzle);
    for (const cell of [wrong, ...solution.slice(1)]) play.toggle(cell, "dragon");
    expect([play.solved, play.full]).toEqual([false, true]);
  });

  it("knows the haunted chamber", () => {
    const haunted = generate("apprentice", 2, ["haunted"]);
    const { haunted: id } = new Play(haunted);
    expect(haunted.solution.map((cell) => haunted.chambers[cell])).not.toContain(id);
    expect(haunted.chambers).toContain(id);
    expect(new Play(puzzle).haunted).toBeUndefined();
  });
});

describe("Check", () => {
  it("finds wrong dragons and wrong marks, until the next move", () => {
    const play = new Play(puzzle);
    const [right = 0] = solution;
    play.toggle(wrong, "dragon");
    play.toggle(right, "mark");
    play.check();
    expect(play.checked).toEqual({ wrong: [wrong, right], forHint: false });
    play.undo();
    expect(play.checked).toBeUndefined();
  });
});

describe("Hint", () => {
  it("counts, and does what it says", async () => {
    const play = new Play(puzzle);
    await play.askHint(engine);
    const step = play.hint?.step;
    expect(play.hints).toBe(1);
    await play.askHint(engine);
    expect(play.hints).toBe(1);
    play.takeHint();
    expect(play.hint).toBeUndefined();
    expect(play.position).toEqual({ dragons: step?.place, marks: step?.out });
  });

  it("leads to the solution", async () => {
    const play = new Play(puzzle);
    for (let i = 0; i < 200 && !play.solved; i++) {
      await play.askHint(engine);
      play.takeHint();
    }
    expect(play.solved).toBe(true);
  });

  it("shows a mistake first, for free", async () => {
    const play = new Play(puzzle);
    play.toggle(wrong, "dragon");
    await play.askHint(engine);
    expect(play.checked).toEqual({ wrong: [wrong], forHint: true });
    expect(play.hints).toBe(0);
  });

  it("is dropped, for free, if the player moves before it comes", async () => {
    const play = new Play(puzzle);
    const asked = play.askHint(engine);
    expect(play.asking).toBe(true);
    play.toggle(solution[0] ?? 0, "dragon");
    await asked;
    expect([play.hint, play.hints, play.asking]).toEqual([undefined, 0, false]);
  });
});

describe("Restart", () => {
  it("clears the board, the history and the hints", async () => {
    const play = new Play(puzzle);
    await play.askHint(engine);
    play.takeHint();
    play.restart();
    expect([play.position, play.history, play.hints]).toEqual([{ dragons: [], marks: [] }, [], 0]);
  });
});
