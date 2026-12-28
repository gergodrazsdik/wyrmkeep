// SPDX-License-Identifier: GPL-3.0-or-later
// The worker's entry: connects host.ts to the worker's globals.

import { EngineHost } from "./host";
import type { Request, Response } from "./protocol";

/** The worker's globals that this uses. The project's types are the page's. */
interface WorkerScope {
  postMessage: (message: Response) => void;
  onmessage: ((event: MessageEvent<Request>) => void) | null;
}
const scope = self as unknown as WorkerScope;

// A message to itself queues behind the messages already waiting, and setTimeout would add a delay.
const { port1, port2 } = new MessageChannel();
const tasks: (() => void)[] = [];
port1.onmessage = () => tasks.shift()?.();

const host = new EngineHost({
  post: (response) => {
    scope.postMessage(response);
  },
  schedule: (task) => {
    tasks.push(task);
    port2.postMessage(undefined);
  },
  now: () => performance.now(),
});

scope.onmessage = (event) => {
  host.handle(event.data);
};
