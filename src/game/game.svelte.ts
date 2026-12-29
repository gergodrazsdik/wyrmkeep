// SPDX-License-Identifier: GPL-3.0-or-later
// A game: the play, its clock, and the documents it is saved to. A solve stops the clock, records the
// score and forgets the game in progress.

import { GENERATOR_VERSION, type Generated, type Level } from "../engine";
import type { Documents } from "../storage";
import { Clock } from "./clock.svelte";
import { Play } from "./play.svelte";
import { restore, toSaved, type Restored } from "./saved";
import { finalTime, recordSolve, today, type Recorded } from "./scoring";

/** How often the time is saved during play, in seconds. */
export const SAVE_EVERY = 5;

export interface GameOptions {
  /** A steady time source in milliseconds, for the clock. */
  readonly now?: () => number;
  /** Today's local day, YYYY-MM-DD, for the scores. */
  readonly today?: () => string;
}

export class Game {
  readonly play: Play;
  clock = $state.raw() as Clock;
  /** What the solve recorded, once the puzzle is solved. */
  recorded = $state.raw<Recorded | undefined>(undefined);
  readonly #puzzle: Generated;
  readonly #docs: Documents;
  readonly #options: GameOptions;
  /** Something has been done in it. Until then it isn't saved, so that opening a puzzle doesn't replace the saved one. */
  #touched: boolean;

  constructor(puzzle: Generated, docs: Documents, resumed?: Restored, options: GameOptions = {}) {
    this.#puzzle = puzzle;
    this.#docs = docs;
    this.#options = options;
    this.#touched = resumed !== undefined;
    this.play = new Play(puzzle, resumed);
    this.clock = new Clock(resumed?.elapsed, options.now);
  }

  /** The time to show: seconds played plus the hints' penalties. */
  get time(): number {
    return finalTime(this.clock.seconds, this.play.hints);
  }

  save(): void {
    const { play, clock } = this;
    if (play.solved || this.recorded) return;
    this.#touched ||= play.history.length > 0 || play.hints > 0;
    if (!this.#touched) return;
    clock.tick();
    const { position, history, hints } = play;
    this.#docs.game.write(toSaved({ puzzle: this.#puzzle, position, history, hints, elapsed: clock.seconds }));
  }

  /** Once the player has solved it: stop the clock, record the score and forget the game in progress. */
  finish(): void {
    const { play, clock } = this;
    if (this.recorded || play.revealed || !play.solved) return;
    clock.stop();
    const { level, seed } = this.#puzzle;
    const recorded = recordSolve(this.#docs.scores.read(), {
      level,
      seed,
      elapsed: clock.seconds,
      hints: play.hints,
      day: (this.#options.today ?? today)(),
    });
    this.#docs.scores.write(recorded.scores);
    this.#docs.game.remove();
    this.recorded = recorded;
  }

  /** Shows the solution, which ends the game without a score. */
  reveal(): void {
    if (this.play.solved) return;
    this.clock.stop();
    this.play.reveal();
    this.#docs.game.remove();
  }

  /** The same puzzle from the start, with the clock and the hints at nothing. */
  restart(): void {
    this.clock.stop();
    this.play.restart();
    this.clock = new Clock(0, this.#options.now);
    this.recorded = undefined;
    this.#touched = false;
    this.#docs.game.remove();
  }
}

/** The saved game, if there is one and it makes sense. With `want`, only if it is that puzzle. */
export function savedGame(
  docs: Documents,
  want?: { readonly level: Level; readonly seed: number; readonly version?: number },
): Restored | undefined {
  const saved = docs.game.read();
  const game = saved ? restore(saved) : undefined;
  if (!game || !want) return game;
  const { level, seed, version } = game.puzzle;
  return level === want.level && seed === want.seed && version === (want.version ?? GENERATOR_VERSION)
    ? game
    : undefined;
}
