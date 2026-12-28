// SPDX-License-Identifier: GPL-3.0-or-later
// A game from its first move to the scores: saving, resuming, solving, giving up.
import { describe, expect, it } from "vitest";
import { generate, TWISTS } from "../../src/engine/index.ts";
import { Game, savedGame } from "../../src/game/game.svelte.ts";
import { SAVED_HISTORY } from "../../src/game/saved.ts";
import { openDocuments } from "../../src/storage/index.ts";
import { MemoryStore } from "../storage/memory.ts";

const puzzle = generate("novice", 0);
const wrong = puzzle.chambers.findIndex((_, cell) => !puzzle.solution.includes(cell));

function start() {
  let ms = 0;
  const docs = openDocuments(new MemoryStore());
  const options = { now: () => ms, today: () => "2026-12-28" };
  const pass = (seconds: number) => (ms += seconds * 1000);
  return { docs, options, pass, game: new Game(puzzle, docs, undefined, options) };
}
const solve = (game: Game) => {
  for (const cell of puzzle.solution) game.play.toggle(cell, "dragon");
};

describe("saving", () => {
  it("waits for the first move, so that a look at a puzzle doesn't replace the saved game", () => {
    const { docs, game } = start();
    game.save();
    expect(savedGame(docs)).toBeUndefined();
    game.play.tap(wrong);
    game.save();
    expect(savedGame(docs)?.position).toEqual({ dragons: [], marks: [wrong] });
  });

  it("keeps the position, undo, the hints and the time", () => {
    const { docs, options, game, pass } = start();
    game.clock.start();
    game.play.tap(wrong);
    game.play.toggle(puzzle.solution[0] ?? 0, "dragon");
    game.play.hints = 2;
    pass(42);
    game.save();
    game.clock.stop();
    const saved = savedGame(docs);
    expect(saved?.puzzle).toEqual(puzzle);
    const resumed = new Game(puzzle, docs, saved, options);
    expect(resumed.time).toBe(42 + 120);
    expect(resumed.play.position).toEqual(game.play.position);
    resumed.play.undo();
    expect(resumed.play.position).toEqual({ dragons: [], marks: [wrong] });
  });

  it("keeps the last undo steps only", () => {
    const { docs, game } = start();
    for (let i = 0; i < SAVED_HISTORY + 5; i++) game.play.tap(wrong);
    game.save();
    expect(savedGame(docs)?.history).toHaveLength(SAVED_HISTORY);
  });

  it("works for every twist", () => {
    for (const twist of TWISTS) {
      const twisted = generate("apprentice", 3, [twist]);
      const docs = openDocuments(new MemoryStore());
      const game = new Game(twisted, docs);
      game.play.hints = 1;
      game.save();
      expect(savedGame(docs)?.puzzle).toEqual(twisted);
    }
  });

  it("finds the game of one puzzle only when asked for it", () => {
    const { docs, game } = start();
    game.play.tap(wrong);
    game.save();
    expect(savedGame(docs, { level: "novice", seed: 0 })).toBeDefined();
    expect(savedGame(docs, { level: "novice", seed: 1 })).toBeUndefined();
    expect(savedGame(docs, { level: "adept", seed: 0 })).toBeUndefined();
  });

  it.each([
    ["a level that doesn't exist", { level: "wizard" }],
    ["a board that's too small for its chambers", { size: 6 }],
    ["a dragon off the board", { solution: [0, 1, 2, 3, 4, 5, 99] }],
    ["an unknown twist", { twists: ["rain"] }],
    ["a broken runestone", { runes: [{ cell: 3 }] }],
    ["a portal without its twin", { portals: [[3]] }],
  ])("ignores a stored puzzle with %s", (_, change) => {
    const { docs, game } = start();
    game.play.tap(wrong);
    game.save();
    const saved = docs.game.read();
    if (!saved) throw new Error("not saved");
    docs.game.write({ ...saved, puzzle: { ...saved.puzzle, ...change } });
    expect(savedGame(docs)).toBeUndefined();
  });

  it("ignores a stored position that doesn't fit the board", () => {
    const { docs, game } = start();
    game.play.tap(wrong);
    game.save();
    const saved = docs.game.read();
    if (!saved) throw new Error("not saved");
    for (const position of ["x", "?".repeat(saved.position.length)]) {
      docs.game.write({ ...saved, position });
      expect(savedGame(docs)).toBeUndefined();
    }
  });
});

describe("the end", () => {
  it("records a solve once, and forgets the game", () => {
    const { docs, game, pass } = start();
    game.clock.start();
    game.play.tap(wrong);
    game.save();
    pass(90);
    game.finish();
    expect(game.recorded).toBeUndefined();
    solve(game);
    game.finish();
    game.finish();
    game.save();
    expect(game.clock.running).toBe(false);
    expect(game.recorded?.result).toMatchObject({ level: "novice", seed: 0, time: 90, hints: 0, day: "2026-12-28" });
    expect(docs.scores.read().levels.novice?.solved).toBe(1);
    expect(docs.game.read()).toBeNull();
  });

  it("can't be undone", () => {
    const { game } = start();
    solve(game);
    game.play.undo();
    expect(game.play.solved).toBe(true);
  });

  it("gives no score for a solution that was shown", () => {
    const { docs, game } = start();
    game.play.tap(wrong);
    game.save();
    game.reveal();
    expect(game.play.solved).toBe(true);
    expect(game.play.contentOf(wrong)).toBe("mark");
    game.finish();
    game.save();
    expect(game.recorded).toBeUndefined();
    expect(docs.scores.read().recent).toEqual([]);
    expect(docs.game.read()).toBeNull();
  });

  it("starts over with nothing on the clock", () => {
    const { docs, game, pass } = start();
    game.clock.start();
    game.play.tap(wrong);
    game.play.hints = 1;
    pass(30);
    game.save();
    game.restart();
    game.save();
    expect(game.time).toBe(0);
    expect(game.play.history).toEqual([]);
    expect(docs.game.read()).toBeNull();
  });
});
