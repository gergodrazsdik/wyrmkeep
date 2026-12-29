// SPDX-License-Identifier: GPL-3.0-or-later
import { expect, it } from "vitest";
import { directionOf } from "../../src/audio/player";
import { mulberry32 } from "../../src/engine/index.ts";

it("brings far calls from both sides, never from straight ahead", () => {
  const random = mulberry32(5);
  const directions = Array.from({ length: 100 }, () => directionOf(random));
  expect(Math.min(...directions)).toBeLessThan(-0.8);
  expect(Math.max(...directions)).toBeGreaterThan(0.8);
  for (const direction of directions) {
    expect(Math.abs(direction)).toBeGreaterThanOrEqual(0.3);
    expect(Math.abs(direction)).toBeLessThanOrEqual(0.95);
  }
});
