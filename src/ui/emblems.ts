// SPDX-License-Identifier: GPL-3.0-or-later
// Each twist's emblem: on its seal beside the rule, and in the smoke when a game starts.

import { SILHOUETTES } from "../assets/silhouettes";
import type { Emblem } from "../effects/emblem";
import type { Twist } from "../engine";

const silhouette = (name: keyof typeof SILHOUETTES): Emblem => ({ path: SILHOUETTES[name], scale: 0.1953 });

export const EMBLEMS: Readonly<Record<Twist, Emblem>> = {
  fire: silhouette("fire"),
  leap: silhouette("griffin"),
  portals: silhouette("portal"),
  haunted: silhouette("ghost"),
  fog: silhouette("fog"),
  runes: { path: "M20 92l4-46 9-26 15-13 17 5 11 17 4 28 2 35z", scale: 1 },
  lanterns: { path: "M50 8l7 12 18 13v7H25v-7l18-13zM31 45h38l5 35H26zM24 85h52l4 9H20z", scale: 1 },
  loop: {
    path: "M16 92V46C16 24 31 9 50 9s34 15 34 37v46M34 92V50c0-11 7-19 16-19s16 8 16 19v42",
    scale: 1,
    line: true,
  },
};
