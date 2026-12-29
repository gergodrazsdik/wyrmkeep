// SPDX-License-Identifier: GPL-3.0-or-later
// The levels, the twists and the techniques: what exists, and how hard each technique is.

/** How a twist changes the rules: more squares guarded, clues on the board, a spare chamber, or hidden walls. */
export type TwistKind = "reach" | "clue" | "chamber" | "veil";

/** The twists, in the order the generator draws them from: changing it changes every seed's puzzle. */
export const TWISTS = ["fire", "leap", "loop", "lanterns", "runes", "portals", "haunted", "fog"] as const;
export type Twist = (typeof TWISTS)[number];

export const TWIST_KIND: Record<Twist, TwistKind> = {
  fire: "reach",
  leap: "reach",
  loop: "reach",
  lanterns: "clue",
  runes: "clue",
  portals: "clue",
  haunted: "chamber",
  fog: "veil",
};

/**
 * The twists of the two easiest levels. Novice has clues that say something about the squares near them;
 * Apprentice adds what reaches across the board. A joined edge, a spare chamber and walls in the fog have
 * to be kept in mind, so they wait for Adept.
 */
const EASIEST = ["lanterns", "runes"] as const satisfies readonly Twist[];
const EASIER = [...EASIEST, "fire", "portals", "leap"] as const satisfies readonly Twist[];

/** What each level draws its twists from. As with TWISTS, the order matters. */
export const LEVEL_TWISTS: Readonly<Record<Level, readonly Twist[]>> = {
  novice: EASIEST,
  apprentice: EASIER,
  adept: TWISTS,
  sorcerer: TWISTS,
  archmage: TWISTS,
};

/** How hard the reasoning is, 1 to 6. */
export type Tier = 1 | 2 | 3 | 4 | 5 | 6;

/** Each technique's tier. The names the player sees are in the message catalogues. */
export const TECHNIQUE_TIER = {
  /** A runestone has all its dragons: the other squares around it are out. */
  rune: 1,
  /** A lantern's light runs along a row or column, so that line's dragon stands in it. */
  lantern: 1,
  /** A portal's twin holds a dragon, so it holds one too. */
  twin: 1,
  /** A portal's twin is empty, so it is too. */
  sealed: 1,
  /** A row, column, chamber or clue has one square left. */
  last: 1,
  /** A chamber owns a whole row and a whole column: its dragon stands where they cross. */
  cross: 2,
  /** A row's or column's squares all lie in one chamber, so the rest of the chamber is out. */
  hall: 2,
  /** A group's squares all lie in one line or chamber, so the rest of that is out. */
  line: 2,
  /** A dragon here would leave a group empty or a clue wrong at once. */
  shadow: 3,
  /** Two chambers share two lines; triple and quad are the same with three and four. */
  pair: 4,
  triple: 4,
  quad: 4,
  /** Every way to place a runestone's missing dragons agrees on a square. */
  runeSet: 4,
  /** A dragon here forces another, and then something breaks. */
  chain1: 5,
  /** The same with two or three forced dragons. */
  chain2: 6,
} as const satisfies Record<string, Tier>;
export type Technique = keyof typeof TECHNIQUE_TIER;

export const LEVELS = ["novice", "apprentice", "adept", "sorcerer", "archmage"] as const;
export type Level = (typeof LEVELS)[number];

export interface LevelRule {
  /** Rows, columns and chambers, before a twist asks for more (boardSize). */
  size: number;
  /** A puzzle of this level needs a technique of at least this tier... */
  floor: Tier;
  /** ...and none above this one. */
  ceiling: Tier;
  /** Or, instead of the floor, this many chain1 steps. */
  manyChains?: number;
}

export const LEVEL_RULE: Record<Level, LevelRule> = {
  novice: { size: 7, floor: 1, ceiling: 2 },
  apprentice: { size: 8, floor: 3, ceiling: 3 },
  adept: { size: 8, floor: 4, ceiling: 4 },
  sorcerer: { size: 9, floor: 5, ceiling: 5 },
  archmage: { size: 9, floor: 6, ceiling: 6, manyChains: 3 },
};

/** A level's board size with these twists. The knight's jump thins out the boards, so it needs more room. */
export function boardSize(level: Level, twists: readonly Twist[]): number {
  const { size } = LEVEL_RULE[level];
  if (!twists.includes("leap")) return size;
  return Math.max(size, twists.length > 1 && level === "adept" ? 9 : 8);
}

/** Twists that can't be in one puzzle. */
export function clashing(twists: readonly Twist[]): boolean {
  const both = (a: Twist, b: Twist) => twists.includes(a) && twists.includes(b);
  // No board up to 9×9 has a solution with full diagonals and the knight's jump; and an empty chamber
  // behind hidden walls leaves too little to reason from.
  return both("fire", "leap") || both("haunted", "fog");
}
