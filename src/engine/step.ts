// SPDX-License-Identifier: GPL-3.0-or-later
// One step of a solution: what follows, and from what. The hints are written from these, so a step
// holds data only, no text.

import type { Chamber, Group, LanternGroup, Line, RuneGroup, Unit } from "./layout";
import type { Technique, Tier } from "./rules";

/** What goes wrong in a position. */
export type Flaw =
  /** The group has no square left for its dragon. */
  | { why: "empty"; group: Group }
  /** Two chambers have no square left, and only one can be haunted. */
  | { why: "haunted"; groups: readonly [Chamber, Chamber] }
  /** The runestone has too many dragons around it, or too few squares left for them. */
  | { why: "over" | "under"; group: RuneGroup }
  /** The two portals can't match: one of them is this square. */
  | { why: "portal"; cell: number };

/** A dragon forced by the ones before it, as the only square left in a group. */
export interface Link {
  cell: number;
  group: Group;
}

export type Reason =
  | { technique: "rune"; rune: RuneGroup }
  | { technique: "lantern"; lantern: LanternGroup; line: Line }
  | { technique: "twin" | "sealed" }
  | { technique: "last"; group: Group }
  | { technique: "cross"; chamber: Chamber; row: Line; column: Line }
  | { technique: "line" | "hall"; group: Group; unit: Unit }
  /** `twin`: the portal a dragon here would come with. */
  | { technique: "shadow"; flaw: Flaw; twin: number | undefined }
  | {
      technique: "pair" | "triple" | "quad";
      chambers: readonly Chamber[];
      lines: readonly Line[];
      /** Which side owns the other: the chambers fill the lines, or the lines fill the chambers. */
      owners: "chambers" | "lines";
      /** One of the chambers may be the haunted one, so there is one more than lines. */
      spare: boolean;
    }
  | { technique: "runeSet"; rune: RuneGroup; ways: number }
  | { technique: "chain1" | "chain2"; flaw: Flaw; links: readonly Link[]; twin: number | undefined };

export type Finding = Reason & {
  /** The squares to look at. */
  cells: readonly number[];
  /** Squares that hold a dragon. */
  place: readonly number[];
  /** Squares that don't. */
  out: readonly number[];
};

export type Step = Finding & { technique: Technique; tier: Tier };
