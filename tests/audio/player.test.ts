// SPDX-License-Identifier: GPL-3.0-or-later
import { expect, it } from "vitest";
import { directionOf, nextCall } from "../../src/audio/player";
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

it("lets the owl call every other time, and no dragon twice in a row", () => {
  const random = mulberry32(5);
  let call = { owl: false, dragon: 0 };
  const calls = Array.from({ length: 60 }, () => (call = nextCall(call, random)));
  expect(calls.map(({ owl }) => owl)).toEqual(calls.map((_, i) => i % 2 === 0));
  const dragons = calls.filter(({ owl }) => !owl).map(({ dragon }) => dragon);
  expect(new Set(dragons)).toEqual(new Set([0, 1, 2]));
  expect(dragons.some((dragon, i) => dragon === dragons[i - 1])).toBe(false);
});
