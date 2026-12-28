// SPDX-License-Identifier: GPL-3.0-or-later
// The game's sounds (made by art/sounds.py), and which ones a move makes.

import type { Changes } from "../game/changes";
import duel from "../assets/sounds/duel.mp3";
import far from "../assets/sounds/far.mp3";
import hint from "../assets/sounds/hint.mp3";
import hum from "../assets/sounds/hum.mp3";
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

export const EFFECTS = { mark, unmark, land, leave, duel, hint, right, wrong, new: fresh, solved };
export type Effect = keyof typeof EFFECTS;

/** Sounds that go on all the time, and how loud each is. */
export const LOOPS = [
  { source: wind, volume: 0.8 },
  { source: hum, volume: 0.6 },
] as const;
/** Sounds that come from far away now and then. */
export const CALLS = [owl, far] as const;

/** The loops repeat between these seconds. An MP3 has silence at its ends, so the files are longer (art/sounds.py). */
export const LOOP_START = 0.1;
export const LOOP_END = 32.1;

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
