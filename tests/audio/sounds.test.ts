// SPDX-License-Identifier: GPL-3.0-or-later
import { expect, test } from "vitest";
import { soundsOf } from "../../src/audio/sounds";
import type { Changes } from "../../src/game/changes";

const nothing: Changes = { landed: [], left: [], marked: [], cleared: [], duels: [], solved: false };

test.each<[string, Partial<Changes>, string[]]>([
  ["nothing", {}, []],
  ["marks", { marked: [1, 2, 3] }, ["mark"]],
  ["wiped marks", { cleared: [1] }, ["unmark"]],
  ["a dragon", { landed: [1] }, ["land"]],
  ["a dragon that clashes", { landed: [1], duels: [[1, 2]] }, ["land", "duel"]],
  ["the last dragon", { landed: [1], solved: true }, ["land", "solved"]],
  ["an emptied board", { left: [1, 2], cleared: [3, 4] }, ["leave"]],
])("%s", (_, changes, sounds) => {
  expect(soundsOf({ ...nothing, ...changes })).toEqual(sounds);
});
