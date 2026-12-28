// SPDX-License-Identifier: GPL-3.0-or-later
// The page's side, talking to a real host through a stand-in worker. Messages are copied and arrive
// later, as with a real one.
import { describe, expect, it } from "vitest";
import { generate, layoutOf, nextStep, stateOf } from "../../src/engine/index.ts";
import { EngineClient, type WorkerLike } from "../../src/worker/client.ts";
import { EngineHost } from "../../src/worker/host.ts";
import type { Request, Response } from "../../src/worker/protocol.ts";

function connect() {
  const sent: Request[] = [];
  const host = new EngineHost({
    post: (response) => {
      const data = structuredClone(response);
      setTimeout(() => worker.onmessage?.({ data } as MessageEvent<Response>), 0);
    },
    schedule: (task) => setTimeout(task, 0),
    now: () => performance.now(),
  });
  const worker: WorkerLike = {
    postMessage: (request) => {
      const data = structuredClone(request);
      sent.push(data);
      setTimeout(() => {
        host.handle(data);
      }, 0);
    },
    onmessage: null,
    onerror: null,
  };
  const generated = () => sent.filter((request) => request.kind === "generate");
  return { client: new EngineClient(worker), worker, sent, generated };
}

describe("the engine's client", () => {
  it("gives generate()'s puzzle and reports the tries", async () => {
    const { client } = connect();
    const tries: number[] = [];
    const puzzle = await client.generate("sorcerer", 3, (attempt) => tries.push(attempt));
    expect(puzzle).toEqual(generate("sorcerer", 3));
    expect(tries.length).toBeGreaterThan(0);
  });

  it("gives the solver's hint, even while a puzzle is being made", async () => {
    const { client } = connect();
    const board = generate("adept", 9);
    const layout = layoutOf(board);
    let made = false;
    const making = client.generate("archmage", 1).then(() => (made = true));
    const dragons = board.solution.slice(0, 1);
    expect(await client.hint({ board, dragons, marks: [] })).toEqual(nextStep(layout, stateOf(layout, dragons)));
    expect(made).toBe(false);
    await making;
  });

  it("hands over a puzzle made ahead, once", async () => {
    const { client, generated } = connect();
    client.makeAhead("apprentice", 3);
    client.makeAhead("apprentice", 3);
    expect(await client.generate("apprentice", 3)).toEqual(generate("apprentice", 3));
    expect(generated()).toHaveLength(1);
    await client.generate("apprentice", 3);
    expect(generated()).toHaveLength(2);
  });

  it("drops a puzzle made ahead when another is wanted", () => {
    const { client, sent, generated } = connect();
    client.makeAhead("archmage", 1);
    client.makeAhead("novice", 1);
    expect(generated().map((request) => request.level)).toEqual(["archmage", "novice"]);
    const cancelled = sent.flatMap((request) => (request.kind === "cancel" ? [request.target] : []));
    expect(cancelled).toEqual([generated()[0]?.id]);
  });

  it("fails when the engine or the worker does", async () => {
    const { client, worker } = connect();
    await expect(client.generate("novice", 2 ** 32)).rejects.toThrow("not a seed");
    const lost = client.generate("novice", 1);
    worker.onerror?.({ message: "no script" } as ErrorEvent);
    await expect(lost).rejects.toThrow("no script");
  });
});
