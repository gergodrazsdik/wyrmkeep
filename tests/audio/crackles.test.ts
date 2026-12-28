// SPDX-License-Identifier: GPL-3.0-or-later
import { expect, it } from "vitest";
import { plan, snap } from "../../src/audio/crackles";
import { mulberry32 } from "../../src/engine";

it("makes short snaps that end in silence", () => {
  const random = mulberry32(2);
  for (let kind = 0; kind < 28; kind++) {
    const sound = snap(kind, 44100, random);
    expect(Math.max(...sound.map(Math.abs))).toBeCloseTo(1, 5);
    expect(Math.abs(sound.at(-1) ?? 1)).toBeLessThan(0.01);
  }
});

it("leaves most of the time silent, and keeps the loud snaps rare", () => {
  const snaps = plan(600, mulberry32(4));
  const perSecond = snaps.length / 600;
  expect(perSecond).toBeGreaterThan(3);
  expect(perSecond).toBeLessThan(9);
  expect(snaps.filter(({ loud }) => loud > 0.5).length / snaps.length).toBeLessThan(0.25);
});
