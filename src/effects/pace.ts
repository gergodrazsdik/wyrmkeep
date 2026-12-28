// SPDX-License-Identifier: GPL-3.0-or-later
// Watches how long frames take, and asks for lighter effects when the device can't keep up.

/** Frames in one measurement, about a second. */
export const WINDOW = 60;
/** Slower than this, in seconds a frame, is too slow: under 45 frames a second. */
const SLOW = 1 / 45;
/** A pause longer than this was the page being away, not a slow frame. */
const AWAY = 0.25;
const LIGHTEST = 0.5;

export class Pace {
  /** How much to draw: 1 is everything. It only goes down. */
  quality = 1;
  #frames = 0;
  #seconds = 0;
  #slowWindows = 0;

  /** Counts a frame. Returns whether the quality changed. */
  frame(seconds: number): boolean {
    if (seconds > AWAY) return false;
    this.#frames++;
    this.#seconds += seconds;
    if (this.#frames < WINDOW) return false;
    const slow = this.#seconds / this.#frames > SLOW;
    this.#frames = this.#seconds = 0;
    this.#slowWindows = slow ? this.#slowWindows + 1 : 0;
    // One slow second can be a puzzle being made.
    if (this.#slowWindows < 2 || this.quality <= LIGHTEST) return false;
    this.#slowWindows = 0;
    this.quality -= 0.25;
    return true;
  }
}
