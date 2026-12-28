// SPDX-License-Identifier: GPL-3.0-or-later

const two = (n: number) => String(n).padStart(2, "0");

/** Seconds as minutes and seconds, 03:07; from an hour on, 1:03:07. */
export function clockTime(seconds: number): string {
  const total = Math.floor(seconds);
  const hours = Math.floor(total / 3600);
  const rest = `${two(Math.floor(total / 60) % 60)}:${two(total % 60)}`;
  return hours > 0 ? `${hours}:${rest}` : rest;
}
