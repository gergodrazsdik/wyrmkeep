// SPDX-License-Identifier: GPL-3.0-or-later
// The game's sounds (made by art/sounds.py; the fire by art/fire.py), and which ones a move makes.

import type { Changes } from "../game/changes";
import duel1 from "../assets/sounds/duel1.mp3";
import duel2 from "../assets/sounds/duel2.mp3";
import far1 from "../assets/sounds/far1.mp3";
import far2 from "../assets/sounds/far2.mp3";
import far3 from "../assets/sounds/far3.mp3";
import fire from "../assets/sounds/fire.mp3";
import hint from "../assets/sounds/hint.mp3";
import hum1 from "../assets/sounds/hum1.mp3";
import hum2 from "../assets/sounds/hum2.mp3";
import hum3 from "../assets/sounds/hum3.mp3";
import hum4 from "../assets/sounds/hum4.mp3";
import land from "../assets/sounds/land.mp3";
import leave from "../assets/sounds/leave.mp3";
import mark from "../assets/sounds/mark.mp3";
import fresh from "../assets/sounds/new.mp3";
import owl from "../assets/sounds/owl.mp3";
import right from "../assets/sounds/right.mp3";
import solved from "../assets/sounds/solved.mp3";
import unmark from "../assets/sounds/unmark.mp3";
import wind from "../assets/sounds/wind.mp3";
import wrong from "../assets/sounds/wrong.mp3";

/** Each effect's versions. They take turns. */
export const EFFECTS = {
  mark: [mark],
  unmark: [unmark],
  land: [land],
  leave: [leave],
  duel: [duel1, duel2],
  hint: [hint],
  right: [right],
  wrong: [wrong],
  new: [fresh],
  solved: [solved],
} as const satisfies Record<string, readonly string[]>;
export type Effect = keyof typeof EFFECTS;

/** A sound that repeats after this many seconds. */
export interface Loop {
  source: string;
  volume: number;
  length: number;
}
/** An MP3 has silence at its start, so a loop begins here, and the files are longer (art/sounds.py). */
export const LOOP_START = 0.1;

/** Passages of it follow one another (fire.ts). */
export const FIRE: string = fire;
export const WIND: Loop = { source: wind, volume: 0.4, length: 23 };
/** The hum's harmonies, in the order they follow one another: D minor, B flat, G minor, C. */
export const HUMS: readonly Loop[] = [hum1, hum2, hum4, hum3].map((source) => ({ source, volume: 0.8, length: 12 }));

/** Sounds that come from far away now and then: a creature of the night, and dragons. */
export const CALLS: readonly string[] = [owl, far1, far2, far3];

/** What a move sounds like. Each sound once, however many squares it changed. */
export function soundsOf({ landed, left, marked, cleared, duels, solved }: Changes): Effect[] {
  const sounds: Effect[] = [];
  if (landed.length > 0) sounds.push("land");
  if (left.length > 0) sounds.push("leave");
  if (solved) sounds.push("solved");
  else if (duels.length > 0) sounds.push("duel");
  if (sounds.length > 0) return sounds;
  if (marked.length > 0) return ["mark"];
  return cleared.length > 0 ? ["unmark"] : [];
}
