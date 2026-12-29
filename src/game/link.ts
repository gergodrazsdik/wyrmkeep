// SPDX-License-Identifier: GPL-3.0-or-later
// Share links (docs/adr/0002-share-codes.md): a puzzle's address holds one short code,
// /play?p=1b8nb7. The first character is the generator's version. The rest is the seed and the level
// as one number, in Crockford's base 32. Opening one makes the same puzzle on the device.

import { GENERATOR_VERSION, LEVELS, MAX_SEED, type Level } from "../engine";

export const isLevel = (value: unknown): value is Level => (LEVELS as readonly unknown[]).includes(value);

/** Crockford's base 32: no i, l, o or u. */
const DIGITS = "0123456789abcdefghjkmnpqrstvwxyz";

/** Read as the digits they look like. */
const ALIASES: Readonly<Record<string, string>> = { i: "1", l: "1", o: "0" };

/** The largest seed and level fit in seven digits. */
const MAX_DIGITS = 7;

function encode(n: number): string {
  let text = "";
  do {
    text = DIGITS.charAt(n % 32) + text;
    n = Math.floor(n / 32);
  } while (n > 0);
  return text;
}

/** The number a run of digits spells, or undefined if one isn't a digit. */
function decode(text: string): number | undefined {
  let n = 0;
  for (const raw of text.toLowerCase()) {
    const digit = DIGITS.indexOf(ALIASES[raw] ?? raw);
    if (digit < 0) return undefined;
    n = n * 32 + digit;
  }
  return n;
}

export const shareCode = (level: Level, seed: number, version = GENERATOR_VERSION): string =>
  encode(version) + encode(seed * LEVELS.length + LEVELS.indexOf(level));

/** The address of a puzzle. */
export const puzzleLink = (level: Level, seed: number, version = GENERATOR_VERSION): string =>
  `/play?p=${shareCode(level, seed, version)}`;

/** The address of a new puzzle of a level. */
export const levelLink = (level: Level): string => `/play?level=${level}`;

/** What a play address asks for. */
export type Asked =
  /** Nothing usable. */
  | { readonly kind: "none" }
  /** Any new puzzle of a level. */
  | { readonly kind: "level"; readonly level: Level }
  | { readonly kind: "puzzle"; readonly level: Level; readonly seed: number }
  /** A puzzle from another version of the generator, which can't be made here. */
  | { readonly kind: "other-version"; readonly level: Level; readonly seed: number; readonly version: number };

export function readLink(params: URLSearchParams): Asked {
  const code = params.get("p");
  if (code === null) {
    const level = params.get("level");
    return isLevel(level) ? { kind: "level", level } : { kind: "none" };
  }
  if (code.length < 2 || code.length > 1 + MAX_DIGITS) return { kind: "none" };
  const version = decode(code.slice(0, 1));
  const n = decode(code.slice(1));
  if (version === undefined || n === undefined) return { kind: "none" };
  const seed = Math.floor(n / LEVELS.length);
  const level = LEVELS[n % LEVELS.length];
  if (level === undefined || seed > MAX_SEED) return { kind: "none" };
  return version === GENERATOR_VERSION
    ? { kind: "puzzle", level, seed }
    : { kind: "other-version", level, seed, version };
}
