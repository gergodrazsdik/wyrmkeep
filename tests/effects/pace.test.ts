// SPDX-License-Identifier: GPL-3.0-or-later
import { expect, test } from "vitest";
import { Pace, WINDOW } from "../../src/effects/pace";

const run = (pace: Pace, seconds: number, windows: number) => {
  for (let i = 0; i < WINDOW * windows; i++) pace.frame(seconds);
  return pace.quality;
};

test("a device that keeps up gets everything", () => {
  expect(run(new Pace(), 1 / 60, 20)).toBe(1);
});

test("a slow one gets less, down to half", () => {
  const pace = new Pace();
  expect(run(pace, 1 / 30, 2)).toBe(0.75);
  expect(run(pace, 1 / 30, 20)).toBe(0.5);
});

test("one slow second and time away don't count", () => {
  const pace = new Pace();
  run(pace, 1 / 30, 1);
  run(pace, 1 / 60, 1);
  run(pace, 1 / 30, 1);
  pace.frame(60);
  expect(run(pace, 1 / 60, 1)).toBe(1);
});
