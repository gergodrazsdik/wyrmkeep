// SPDX-License-Identifier: GPL-3.0-or-later
// What the worker does, apart from the worker's globals, so that it runs in tests.
//
// Making a hard puzzle can take seconds on a phone, and a worker does one thing at a time. So puzzles are
// made in short slices, one after the other, and between two slices the worker reads its messages: a
// hint never waits for a puzzle.

import { generating, layoutOf, nextStep, stateOf } from "../engine";
import type { Position, Request, Response } from "./protocol";

/** How long a slice runs before the worker reads its messages. */
export const SLICE_MS = 8;

interface Job {
  id: number;
  steps: ReturnType<typeof generating>;
  /** The try last reported. */
  reported: number;
}

export interface HostOptions {
  post: (response: Response) => void;
  /** Runs a task after the messages that are already waiting. */
  schedule: (task: () => void) => void;
  /** A clock in milliseconds. */
  now: () => number;
}

function hintFor({ board, dragons, marks }: Position) {
  const layout = layoutOf(board);
  return nextStep(layout, stateOf(layout, dragons, marks));
}

export class EngineHost {
  readonly #options: HostOptions;
  readonly #jobs: Job[] = [];
  #scheduled = false;

  constructor(options: HostOptions) {
    this.#options = options;
  }

  handle(request: Request): void {
    const { id } = request;
    switch (request.kind) {
      case "generate":
        this.#jobs.push({ id, steps: generating(request.level, request.seed), reported: 0 });
        this.#schedule();
        break;
      case "hint":
        this.#orFail(id, () => {
          this.#options.post({ id, kind: "hint", step: hintFor(request.position) });
        });
        break;
      case "cancel": {
        const index = this.#jobs.findIndex((job) => job.id === request.target);
        if (index >= 0) this.#jobs.splice(index, 1);
        break;
      }
    }
  }

  /** Turns an exception into an answer, so that the page isn't left waiting, and gives undefined. */
  #orFail<T>(id: number, task: () => T): T | undefined {
    try {
      return task();
    } catch (error) {
      this.#options.post({ id, kind: "error", message: error instanceof Error ? error.message : String(error) });
      return undefined;
    }
  }

  #schedule(): void {
    if (this.#scheduled || this.#jobs.length === 0) return;
    this.#scheduled = true;
    this.#options.schedule(() => {
      this.#scheduled = false;
      const [job] = this.#jobs;
      if (job) {
        const finished = this.#orFail(job.id, () => this.#slice(job)) ?? true;
        if (finished) this.#jobs.shift();
      }
      this.#schedule();
    });
  }

  /** Works on a job for one slice, and tells whether it is finished. */
  #slice(job: Job): boolean {
    const { now, post } = this.#options;
    const end = now() + SLICE_MS;
    for (;;) {
      const next = job.steps.next();
      if (next.done) {
        post({ id: job.id, kind: "puzzle", puzzle: next.value });
        return true;
      }
      if (now() < end) continue;
      if (next.value > job.reported) {
        job.reported = next.value;
        post({ id: job.id, kind: "progress", attempt: next.value });
      }
      return false;
    }
  }
}
