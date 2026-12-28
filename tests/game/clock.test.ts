// SPDX-License-Identifier: GPL-3.0-or-later
import { expect, it } from "vitest";
import { Clock } from "../../src/game/clock.svelte.ts";

it("counts whole seconds, and only while it runs", () => {
  let now = 0;
  const clock = new Clock(10, () => now);
  clock.start();
  now += 2500;
  clock.stop();
  now += 60_000;
  clock.tick();
  expect([clock.seconds, clock.running]).toEqual([12, false]);
  clock.start();
  now += 500;
  clock.stop();
  expect(clock.seconds).toBe(13);
});
