// SPDX-License-Identifier: GPL-3.0-or-later
import { expect, it } from "vitest";
import { passage } from "../../src/audio/fire";
import { mulberry32 } from "../../src/engine";

it("takes each passage from another place, inside the recording", () => {
  const random = mulberry32(3);
  let last = 0;
  for (let i = 0; i < 500; i++) {
    const { from, lasts, speed } = passage(11, last, random);
    expect(from).toBeGreaterThanOrEqual(0);
    expect(from + lasts).toBeLessThanOrEqual(11);
    // Long enough for its fades.
    expect(lasts / speed).toBeGreaterThan(3);
    expect(Math.abs(from - last)).toBeGreaterThan(1);
    last = from;
  }
});
