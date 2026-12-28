// SPDX-License-Identifier: GPL-3.0-or-later
import { describe, expect, it } from "vitest";
import { generate, type Twist } from "../../src/engine/index.ts";
import { Play } from "../../src/game/play.svelte.ts";
import { catalogues } from "../../src/i18n/messages.ts";
import { cluesOf, squareLabel } from "../../src/ui/play/labels.ts";
import { clockTime } from "../../src/ui/play/time.ts";

const start = (seed: number, ...twists: Twist[]) => new Play(generate("novice", seed, twists));
const label = (play: Play, cell: number, language: "en" | "hu" = "en") =>
  squareLabel(play, cell, cluesOf(play).get(cell), true, catalogues[language]);
const solve = (play: Play) => {
  for (const cell of play.puzzle.solution) play.toggle(cell, "dragon");
};

describe("a square's spoken label", () => {
  it("says where it is, its chamber and what is on it", () => {
    const play = start(0);
    expect(label(play, 0)).toMatch(/^A1, [A-Z][a-z ]+ chamber, empty$/);
    play.toggle(0, "dragon");
    expect(label(play, 0)).toMatch(/, dragon$/);
    expect(label(play, 1)).toMatch(/, guarded$/);
    play.toggle(1, "dragon");
    expect(label(play, 1)).toMatch(/, dragon, breaks a rule$/);
    expect(label(play, 0, "hu")).toMatch(/^A1, \S+ terem, sárkány, szabályt sért$/);
  });

  it("names the clues", () => {
    const stones = start(1, "runes");
    const { cell, count } = stones.puzzle.runes[0] ?? { cell: 0, count: -1 };
    expect(label(stones, cell)).toMatch(new RegExp(`, runestone ${count}$`));
    const lamps = start(1, "lanterns");
    expect(label(lamps, lamps.puzzle.lanterns[0]?.cell ?? 0)).toMatch(/, lantern shining [a-z ]+$/);
    const gates = start(1, "portals");
    expect(label(gates, gates.puzzle.portals[0]?.[1] ?? 0)).toMatch(/, portal 1, empty$/);
  });

  it("keeps what the fog hides until the end", () => {
    const play = start(1, "fog");
    const cell = play.puzzle.fog[0] ?? 0;
    expect(label(play, cell)).toContain(", in the fog, ");
    solve(play);
    expect(label(play, cell)).toContain(" chamber, ");
  });

  it("keeps the haunted chamber until the end", () => {
    const play = start(1, "haunted");
    const cell = play.puzzle.chambers.indexOf(play.haunted ?? -1);
    expect(label(play, cell)).not.toContain("haunted");
    solve(play);
    expect(label(play, cell)).toContain(", haunted, ");
  });
});

describe("clockTime", () => {
  it("is minutes and seconds", () => {
    expect([0, 67, 3600].map(clockTime)).toEqual(["00:00", "01:07", "60:00"]);
  });
});
