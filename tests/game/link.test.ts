// SPDX-License-Identifier: GPL-3.0-or-later
// Share links: codes there and back, and what a bad one asks for.
import { describe, expect, it } from "vitest";
import { GENERATOR_VERSION, LEVELS, MAX_SEED } from "../../src/engine/index.ts";
import { levelLink, puzzleLink, readLink, shareCode } from "../../src/game/link.ts";

const asked = (link: string) => readLink(new URL(link, "https://example.com").searchParams);
const NONE = { kind: "none" };

describe("a puzzle's link", () => {
  it("gives back every level, with the first seed and the last", () => {
    for (const level of LEVELS) {
      for (const seed of [0, 48213, MAX_SEED]) {
        expect(asked(puzzleLink(level, seed))).toEqual({ kind: "puzzle", level, seed });
      }
    }
  });

  // Links that were shared must go on working.
  it("keeps its form", () => {
    expect(shareCode("novice", 0, 1)).toBe("10");
    expect(shareCode("adept", 48213, 1)).toBe("17bdb");
    expect(shareCode("archmage", MAX_SEED, 1)).toBe("1kzzzzzz");
  });

  it("reads capitals and the letters that look like digits", () => {
    expect(asked("/play?p=27BDB")).toEqual({ kind: "puzzle", level: "adept", seed: 48213 });
    expect(asked("/play?p=21I")).toEqual(asked("/play?p=211"));
    expect(asked("/play?p=2lo")).toEqual(asked("/play?p=210"));
  });

  it("from another version of the generator says so", () => {
    const version = GENERATOR_VERSION + 1;
    expect(asked(puzzleLink("adept", 5, version))).toEqual({ kind: "other-version", level: "adept", seed: 5, version });
  });

  it.each(["", "1", "1!", "1u", "1zzzzzzz", "1000000000"])("asks for nothing when its code is %j", (code) => {
    expect(asked(`/play?p=${code}`)).toEqual(NONE);
  });
});

it("a level's link asks for any puzzle of it", () => {
  expect(asked(levelLink("sorcerer"))).toEqual({ kind: "level", level: "sorcerer" });
  expect(asked("/play?level=toString")).toEqual(NONE);
  expect(asked("/play")).toEqual(NONE);
});
