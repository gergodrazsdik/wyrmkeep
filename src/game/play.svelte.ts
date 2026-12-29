// SPDX-License-Identifier: GPL-3.0-or-later
// The puzzle being played, as reactive state: the position, undo, and what Hint and Check found. The
// rules of a move are in position.ts; this keeps track of them for the screen.

import { hauntedChamber, layoutOf, stateOf, type Layout, type Puzzle, type Step } from "../engine";
import { chamberColours, type Colour } from "./colours";
import {
  AFTER_TAP,
  clashes,
  contentOf,
  guardedSquares,
  hauntedIn,
  isSolved,
  mistakes,
  put,
  START,
  type Content,
  type Position,
} from "./position";

/** Undo steps kept, as in the prototype. */
export const HISTORY_LIMIT = 200;

/** A hint adds this to the time, in seconds. */
export const HINT_PENALTY = 30;

export interface Hint {
  step: Step;
  /** The haunted chamber, if the board already gave it away. */
  haunted: number | undefined;
}

/** What Check found. `forHint`: Hint found the mistakes, and gave no hint. */
export interface Checked {
  wrong: readonly number[];
  forHint: boolean;
}

/** Asks the engine for the next step (EngineClient.hint). */
export type AskHint = (position: Position & { board: Puzzle }) => Promise<Step | undefined>;

/** Where a saved game was left. */
export interface Resumed {
  readonly position: Position;
  readonly history: readonly Position[];
  readonly hints: number;
}

/** A finger or mouse drawn over the squares. */
interface Stroke {
  from: number;
  before: Position;
  /** What it leaves behind: marks, or nothing if it began on a mark. */
  leaves: Content;
  moved: boolean;
}

export class Play {
  readonly puzzle: Puzzle & { seed: number; version: number };
  readonly layout: Layout;
  readonly colours: readonly Colour[];
  /** The chamber that turns out to be haunted. Shown once the puzzle is solved. */
  readonly haunted: number | undefined;
  // Raw state: the lists go to the worker, which can't take Svelte's proxies.
  position = $state.raw<Position>(START);
  history = $state.raw<readonly Position[]>([]);
  hint = $state.raw<Hint | undefined>(undefined);
  checked = $state.raw<Checked | undefined>(undefined);
  /** How many hints were given. */
  hints = $state(0);
  /** The player gave up and was shown the solution. */
  revealed = $state(false);
  /** A hint is on its way. */
  asking = $state(false);
  readonly solved = $derived.by(() => isSolved(this.puzzle, this.position));
  /** Every dragon is out, but not where they belong. */
  readonly full = $derived.by(() => !this.solved && this.position.dragons.length >= this.puzzle.solution.length);
  readonly guarded = $derived.by(() => guardedSquares(this.layout, this.position));
  readonly clashing = $derived.by(() => clashes(this.layout, this.position));
  #stroke: Stroke | undefined;

  /** A new game, or one that goes on from where it was left. */
  constructor(puzzle: Puzzle & { seed: number; version: number }, resumed?: Resumed) {
    this.puzzle = puzzle;
    this.layout = layoutOf(puzzle);
    this.colours = chamberColours(puzzle.seed);
    this.haunted = hauntedIn(puzzle);
    if (resumed) {
      this.position = resumed.position;
      this.history = resumed.history;
      this.hints = resumed.hints;
    }
  }

  contentOf(cell: number): Content {
    return contentOf(this.position, cell);
  }

  /** A runestone or a lantern stands there. */
  isBlocked(cell: number): boolean {
    return this.layout.blocked.includes(cell);
  }

  /** Empty, ruled out, dragon, and empty again. */
  tap(cell: number): void {
    this.#move(this.#put(this.position, cell, AFTER_TAP[this.contentOf(cell)]));
  }

  /** Puts this on the square, or clears it if it's already there. */
  toggle(cell: number, content: "mark" | "dragon"): void {
    this.#move(this.#put(this.position, cell, this.contentOf(cell) === content ? "empty" : content));
  }

  /** A press on a square: a tap if it ends there, or the start of a stroke. */
  press(cell: number): void {
    if (this.solved) return;
    const leaves = this.contentOf(cell) === "mark" ? "empty" : "mark";
    this.#stroke = { from: cell, before: this.position, leaves, moved: false };
  }

  /** The press moved onto a square: the stroke marks the empty squares it crosses, or clears marks. */
  drag(cell: number): void {
    const stroke = this.#stroke;
    if (!stroke || (!stroke.moved && cell === stroke.from)) return;
    if (!stroke.moved) {
      stroke.moved = true;
      this.#forget();
      this.#paint(stroke.from, stroke.leaves);
    }
    this.#paint(cell, stroke.leaves);
  }

  /** The press ended, on a square or off the board. A whole stroke is one undo step. */
  release(cell?: number): void {
    const stroke = this.#stroke;
    this.#stroke = undefined;
    if (!stroke) return;
    if (stroke.moved) this.#move(this.position, stroke.before);
    else if (cell === stroke.from) this.tap(cell);
  }

  undo(): void {
    const before = this.history.at(-1);
    if (!before || this.solved) return;
    this.#stroke = undefined;
    this.history = this.history.slice(0, -1);
    this.position = before;
    this.#forget();
  }

  /** Back to the empty board. The hints given are forgotten too. */
  restart(): void {
    this.#stroke = undefined;
    this.position = START;
    this.history = [];
    this.hints = 0;
    this.revealed = false;
    this.#forget();
  }

  /** Puts every dragon where it belongs. The crosses stay where they are right. */
  reveal(): void {
    if (this.solved) return;
    this.#stroke = undefined;
    const { solution } = this.puzzle;
    this.position = { dragons: solution, marks: this.position.marks.filter((cell) => !solution.includes(cell)) };
    this.history = [];
    this.revealed = true;
    this.#forget();
  }

  check(forHint = false): void {
    if (this.solved) return;
    this.hint = undefined;
    this.checked = { wrong: mistakes(this.puzzle, this.position), forHint };
  }

  /** Asks for the next step. With a mistake on the board it shows that instead, for free. */
  async askHint(ask: AskHint): Promise<void> {
    if (this.solved || this.hint || this.asking) return;
    if (mistakes(this.puzzle, this.position).length > 0) {
      this.check(true);
      return;
    }
    const { position } = this;
    this.asking = true;
    try {
      const step = await ask({ board: this.puzzle, ...position });
      // The player went on in the meantime.
      if (!step || this.position !== position) return;
      this.checked = undefined;
      this.hints += 1;
      this.hint = {
        step,
        haunted: hauntedChamber(this.layout, stateOf(this.layout, position.dragons, position.marks)),
      };
    } finally {
      this.asking = false;
    }
  }

  /** Does what the hint says. */
  takeHint(): void {
    if (!this.hint) return;
    const { place, out } = this.hint.step;
    let next = this.position;
    for (const cell of place) next = put(next, cell, "dragon");
    for (const cell of out) if (contentOf(next, cell) === "empty") next = put(next, cell, "mark");
    this.#move(next);
  }

  /** Nothing goes on a blocked square. */
  #put(position: Position, cell: number, content: Content): Position {
    return this.isBlocked(cell) ? position : put(position, cell, content);
  }

  #paint(cell: number, leaves: Content): void {
    const paints = leaves === "mark" ? "empty" : "mark";
    if (this.contentOf(cell) === paints) this.position = this.#put(this.position, cell, leaves);
  }

  #move(next: Position, before = this.position): void {
    if (next === before || isSolved(this.puzzle, before)) return;
    this.history = [...this.history, before].slice(-HISTORY_LIMIT);
    this.position = next;
    this.#forget();
  }

  /** The board changed, so what Hint and Check said no longer holds. */
  #forget(): void {
    this.hint = undefined;
    this.checked = undefined;
  }
}
