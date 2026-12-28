// SPDX-License-Identifier: GPL-3.0-or-later

/** Seconds as minutes and seconds, 03:07. */
export const clockTime = (seconds: number): string =>
  `${String(Math.floor(seconds / 60)).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`;
