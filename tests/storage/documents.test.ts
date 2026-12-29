// SPDX-License-Identifier: GPL-3.0-or-later
// The three documents: round trips, and what a bad value reads as.
import { describe, expect, it } from "vitest";
import { emptyScores, openDocuments, type SavedGame, type Scores } from "../../src/storage/index.ts";
import { MemoryStore } from "./memory.ts";

const GAME: SavedGame = { puzzle: { level: "novice" }, position: "..x", history: ["..."], elapsed: 61, hints: 1 };

const SCORES: Scores = {
  levels: { novice: { solved: 2, clean: 1, totalTime: 300, best: { time: 120, hints: 0 } } },
  recent: [{ level: "novice", seed: 4, time: 120, hints: 0, day: "2026-12-09", best: true }],
  streak: { days: 3, last: "2026-12-09" },
};

function open() {
  const store = new MemoryStore();
  const put = (name: string, fields: object) => {
    store.items.set(`wyrmkeep.${name}`, JSON.stringify({ schema: 1, ...fields }));
  };
  return { put, docs: openDocuments(store) };
}

describe("the game in progress", () => {
  it("is empty at first, round-trips, and is removed", () => {
    const { docs } = open();
    expect(docs.game.read()).toBeNull();
    docs.game.write(GAME);
    expect(docs.game.read()).toEqual(GAME);
    docs.game.remove();
    expect(docs.game.read()).toBeNull();
  });

  it.each([
    ["no puzzle", { puzzle: null }],
    ["a position that isn't text", { position: 4 }],
    ["a negative time", { elapsed: -1 }],
    ["a history entry that isn't text", { history: [1] }],
  ])("reads nothing for %s", (_, change) => {
    const { put, docs } = open();
    put("game", { ...GAME, ...change });
    expect(docs.game.read()).toBeNull();
  });
});

describe("the scores", () => {
  it("are empty at first and round-trip", () => {
    const { docs } = open();
    expect(docs.scores.read()).toEqual(emptyScores());
    docs.scores.write(SCORES);
    expect(docs.scores.read()).toEqual(SCORES);
  });

  it("drop a bad entry and keep the rest", () => {
    const { put, docs } = open();
    put("scores", {
      levels: { ...SCORES.levels, adept: { solved: "many" } },
      recent: [...SCORES.recent, { level: "adept", day: "yesterday" }],
      streak: { days: 1, last: "soon" },
    });
    expect(docs.scores.read()).toEqual({ ...SCORES, streak: { days: 0, last: null } });
  });
});

describe("the settings", () => {
  it("follow the browser and the system at first, and round-trip", () => {
    const { docs } = open();
    const first = docs.settings.read();
    expect(first).toMatchObject({ language: null, effects: null });
    const changed = { ...first, language: "hu", effects: false, ambienceVolume: 0 };
    docs.settings.write(changed);
    expect(docs.settings.read()).toEqual(changed);
  });

  it("keep the good ones when one is bad", () => {
    const { put, docs } = open();
    const { muted, masterVolume, effectsVolume, musicVolume, fireVolume } = docs.settings.read();
    put("settings", { language: "hu", dots: "no", effectsVolume: 7, ambienceVolume: 0.1 });
    expect(docs.settings.read()).toEqual({
      ...{ language: "hu", effects: null, dots: true },
      ...{ muted, masterVolume, effectsVolume, musicVolume, fireVolume, ambienceVolume: 0.1 },
    });
  });
});
