// SPDX-License-Identifier: GPL-3.0-or-later
// Which colour each chamber has. It follows from the seed, so a puzzle looks the same everywhere.

import { mulberry32, shuffle } from "../engine";

export const COLOURS = [
  "ruby",
  "amber",
  "citrine",
  "emerald",
  "turquoise",
  "sapphire",
  "amethyst",
  "rose",
  "pearl",
  "bronze",
] as const;
export type Colour = (typeof COLOURS)[number];

/** Each chamber's colour, by its id. */
export const chamberColours = (seed: number): Colour[] => shuffle([...COLOURS], mulberry32(seed + 1));
