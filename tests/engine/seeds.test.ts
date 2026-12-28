// SPDX-License-Identifier: GPL-3.0-or-later
// The recorded seed list: these levels and seeds still give the puzzles they gave when recorded, under
// the same generator version. Share links depend on it. A change that alters a puzzle has to raise
// GENERATOR_VERSION (src/engine/generate.ts) and record the list again with `just record-seeds`.
import { readFileSync, writeFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { generate, GENERATOR_VERSION, LEVELS, MAX_SEED, type Generated } from "../../src/engine/index.ts";

const FILE = new URL("./recorded-seeds.json", import.meta.url);
const SEEDS = [0, 1, 48213, MAX_SEED];
const CASES = LEVELS.flatMap((level) => SEEDS.map((seed) => ({ level, seed })));

/** A puzzle on a few short lines, so that a change shows in the diff. The version is recorded once. */
function brief({ level, seed, size, attempts, twists, chambers, solution, ...rest }: Generated) {
  const { runes, lanterns, portals, fog, shapes } = rest;
  return {
    level,
    seed,
    attempts,
    twists: twists.join("+"),
    // A chamber is a letter, a row is a word.
    chambers: solution
      .map((_, row) =>
        chambers
          .slice(row * size, (row + 1) * size)
          .map((chamber) => String.fromCharCode(65 + chamber))
          .join(""),
      )
      .join(" "),
    solution: solution.join(" "),
    runes: runes.map((rune) => `${rune.cell}:${rune.count}`).join(" "),
    lanterns: lanterns.map((lantern) => `${lantern.cell}:${lantern.direction}`).join(" "),
    portals: portals.map((pair) => pair.join("-")).join(" "),
    fog: fog.join(" "),
    shapes: shapes.map((shape) => `${shape.name}:${shape.chamber}`).join(" "),
  };
}

if (process.env.RECORD_SEEDS === "1") {
  it("records the seed list", { timeout: 120_000 }, () => {
    const puzzles = CASES.map(({ level, seed }) => brief(generate(level, seed)));
    writeFileSync(FILE, `${JSON.stringify({ version: GENERATOR_VERSION, puzzles }, null, 2)}\n`);
  });
} else {
  const recorded = JSON.parse(readFileSync(FILE, "utf8")) as {
    version: number;
    puzzles: ReturnType<typeof brief>[];
  };

  describe("the recorded seed list", () => {
    it("was recorded with this generator version, for every level and seed", () => {
      expect(recorded.version, "record the list again with `just record-seeds`").toBe(GENERATOR_VERSION);
      expect(recorded.puzzles.map(({ level, seed }) => ({ level, seed }))).toEqual(CASES);
    });

    it.each(recorded.puzzles)("still gives $level puzzle $seed", { timeout: 60_000 }, (puzzle) => {
      expect(
        brief(generate(puzzle.level, puzzle.seed)),
        "the seed now gives another puzzle: raise GENERATOR_VERSION and record again, or undo the change",
      ).toEqual(puzzle);
    });
  });
}
