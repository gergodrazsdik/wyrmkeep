// SPDX-License-Identifier: GPL-3.0-or-later
import { expect, it } from "vitest";
import { chamberColours, COLOURS } from "../../src/game/colours.ts";

it("gives every chamber its own colour, the same for a seed every time", () => {
  for (const seed of [0, 1, 123_456]) {
    expect([...chamberColours(seed)].sort()).toEqual([...COLOURS].sort());
    expect(chamberColours(seed)).toEqual(chamberColours(seed));
  }
  expect(chamberColours(0)).not.toEqual(chamberColours(1));
});
