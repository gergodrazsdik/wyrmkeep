// SPDX-License-Identifier: GPL-3.0-or-later
// The lute: every tune fills its bars, and a string sounds the note it is asked for.
import { describe, expect, it } from "vitest";
import { pluck } from "../../src/audio/lute";
import { nextTune } from "../../src/audio/music";
import { lengthOf, perform, readNotes, TUNES } from "../../src/audio/tunes";
import { mulberry32 } from "../../src/engine";

describe.each(TUNES)("$name", (tune) => {
  it("has three beats in every bar, and a bass note for each", () => {
    const bars = tune.melody.split("|").map((bar) => {
      const words = bar.trim().split(/\s+/);
      return words.reduce((sum, word) => sum + Number(word.split("*")[1] ?? 1), 0);
    });
    if (tune.pickup > 0) expect(bars.shift()).toBe(tune.pickup);
    expect(bars.filter((beats) => beats !== 3)).toEqual([]);
    expect(readNotes(tune.bass)).toHaveLength(bars.length);
  });

  it("stays on the lute, and in time", () => {
    const played = perform(tune, mulberry32(1));
    for (const { pitch, at } of played) {
      expect(pitch).toBeGreaterThanOrEqual(-20);
      expect(pitch).toBeLessThanOrEqual(16);
      expect(at).toBeLessThan(lengthOf(tune) * 2 * tune.beat + 1);
    }
  });
});

it("reads notes, sharps and rests", () => {
  expect(readNotes("c4 | r*2 c#5*.5")).toEqual([
    { pitch: 0, start: 0, beats: 1 },
    { pitch: 13, start: 3, beats: 0.5 },
  ]);
  expect(() => readNotes("h4")).toThrow("not a note");
});

it("plucks a string in tune", () => {
  const rate = 44100;
  for (const pitch of [-17, 2, 14]) {
    const sound = pluck(pitch, rate, mulberry32(3)).subarray(4000, 24000);
    // The sound matches itself best when it is moved by one wave.
    const wave = rate / (261.63 * 2 ** (pitch / 12));
    const match = (shift: number) => {
      const whole = Math.floor(shift);
      const part = shift - whole;
      let sum = 0;
      for (let i = 0; i < 16000; i++) {
        sum += (sound[i] ?? 0) * ((sound[i + whole] ?? 0) * (1 - part) + (sound[i + whole + 1] ?? 0) * part);
      }
      return sum;
    };
    // Over ten waves, a third of a semitone either way is worse.
    expect(match(wave * 10)).toBeGreaterThan(match(wave * 10 * 1.02));
    expect(match(wave * 10)).toBeGreaterThan(match(wave * 10 * 0.98));
  }
});

it("never plays the same tune twice in a row", () => {
  const random = mulberry32(5);
  for (let i = 0, last = 0; i < 50; i++) {
    const { index } = nextTune(last, random);
    expect(index).not.toBe(last);
    last = index;
  }
});
