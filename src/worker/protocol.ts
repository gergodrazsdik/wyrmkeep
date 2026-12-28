// SPDX-License-Identifier: GPL-3.0-or-later
// The messages between the page and the engine's worker. One request per puzzle or hint, never per
// square. Every response carries the id of the request it answers.

import type { Board, Generated, Level, Step } from "../engine";

/** Where the player stands. Both are plain lists of squares. */
export interface Position {
  board: Board;
  dragons: readonly number[];
  marks: readonly number[];
}

export type Request = { id: number } & (
  | { kind: "generate"; level: Level; seed: number }
  | { kind: "hint"; position: Position }
  /** Drops a generation, waiting or under way. It gets no answer. */
  | { kind: "cancel"; target: number }
);

export type Response = { id: number } &
  /** A generation is on this try. */
  (
    | { kind: "progress"; attempt: number }
    | { kind: "puzzle"; puzzle: Generated }
    /** The next step. None if no technique applies, which means a mistake on the board. */
    | { kind: "hint"; step: Step | undefined }
    | { kind: "error"; message: string }
  );
