// SPDX-License-Identifier: GPL-3.0-or-later
// The page's side of the worker: promises for puzzles and hints, and the next puzzle made while the
// current one is played. Which puzzle comes next is the game's choice.

import type { Generated, Level, Step } from "../engine";
import type { Position, Request, Response } from "./protocol";

/** What the client needs of a Worker. Tests pass a stand-in. */
export interface WorkerLike {
  postMessage: (message: Request) => void;
  onmessage: ((event: MessageEvent<Response>) => void) | null;
  /** The worker's script failed to load or threw. */
  onerror: ((event: ErrorEvent) => void) | null;
}

type Answer = Exclude<Response, { kind: "progress" }>;
type OnProgress = (attempt: number) => void;

interface Waiting {
  resolve: (answer: Answer) => void;
  reject: (error: Error) => void;
  onProgress: OnProgress | undefined;
}

interface Making {
  id: number;
  puzzle: Promise<Generated>;
}

const unexpected = (answer: Answer): Error =>
  new Error(answer.kind === "error" ? answer.message : `unexpected answer: ${answer.kind}`);

export class EngineClient {
  readonly #worker: WorkerLike;
  #lastId = 0;
  readonly #waiting = new Map<number, Waiting>();
  /** The puzzles made ahead that nobody asked for yet, by level and seed. */
  readonly #ahead = new Map<string, Making>();

  constructor(worker: WorkerLike) {
    this.#worker = worker;
    worker.onmessage = ({ data }) => {
      const waiting = this.#waiting.get(data.id);
      if (data.kind === "progress") {
        waiting?.onProgress?.(data.attempt);
        return;
      }
      this.#waiting.delete(data.id);
      waiting?.resolve(data);
    };
    worker.onerror = (event) => {
      const error = new Error(`the engine's worker failed: ${event.message}`);
      for (const { reject } of this.#waiting.values()) reject(error);
      this.#waiting.clear();
      this.#ahead.clear();
    };
  }

  /** The puzzle for a level and a seed: the one made ahead, or a new one. */
  generate(level: Level, seed: number, onProgress?: OnProgress): Promise<Generated> {
    const key = `${level} ${seed}`;
    const ahead = this.#ahead.get(key);
    if (!ahead) return this.#make(level, seed, onProgress).puzzle;
    this.#ahead.delete(key);
    const waiting = this.#waiting.get(ahead.id);
    if (waiting) waiting.onProgress = onProgress;
    return ahead.puzzle;
  }

  /** Starts on a puzzle for a later generate(), and drops any other that was made ahead. */
  makeAhead(level: Level, seed: number): void {
    const key = `${level} ${seed}`;
    for (const [other, { id }] of this.#ahead) {
      if (other === key) continue;
      this.#ahead.delete(other);
      this.#waiting.delete(id);
      this.#worker.postMessage({ id: this.#nextId(), kind: "cancel", target: id });
    }
    if (this.#ahead.has(key)) return;
    const making = this.#make(level, seed);
    // If it fails, whoever asks for the puzzle hears about it. Until then nobody listens.
    making.puzzle.catch(() => undefined);
    this.#ahead.set(key, making);
  }

  /** The next step from here, or undefined if no technique applies. */
  async hint(position: Position): Promise<Step | undefined> {
    const answer = await this.#ask({ id: this.#nextId(), kind: "hint", position });
    if (answer.kind !== "hint") throw unexpected(answer);
    return answer.step;
  }

  #nextId(): number {
    return ++this.#lastId;
  }

  #make(level: Level, seed: number, onProgress?: OnProgress): Making {
    const id = this.#nextId();
    const puzzle = this.#ask({ id, kind: "generate", level, seed }, onProgress).then((answer) => {
      if (answer.kind !== "puzzle") throw unexpected(answer);
      return answer.puzzle;
    });
    return { id, puzzle };
  }

  #ask(request: Request, onProgress?: OnProgress): Promise<Answer> {
    return new Promise((resolve, reject) => {
      this.#waiting.set(request.id, { resolve, reject, onProgress });
      this.#worker.postMessage(request);
    });
  }
}

export const startEngine = (): EngineClient =>
  new EngineClient(new Worker(new URL("./engine.worker.ts", import.meta.url), { type: "module", name: "engine" }));
