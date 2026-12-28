// SPDX-License-Identifier: GPL-3.0-or-later
// Plays the sounds. Browsers allow sound only after the player has done something, so nothing is
// loaded or played before the first press or key. A sound that can't be loaded stays silent.

import { CALLS, EFFECTS, LOOP_END, LOOP_START, LOOPS, type Effect } from "./sounds";

export interface Volumes {
  /** The night around the keep, from 0 to 1. */
  ambience: number;
  /** What the board does, from 0 to 1. */
  effects: number;
}

/** Seconds between far calls: at least, and up to this many more. */
const CALL_WAIT = 25;
const CALL_SPREAD = 45;
/** The same effect again sooner than this, in seconds, is left out: a fast stroke over many squares. */
const REPEAT = 0.07;

/** Loudness as the ear hears it: halfway on the slider sounds about half as loud. */
const gainOf = (volume: number) => volume ** 2;

export class Player {
  #volumes: Volumes;
  #context: AudioContext | undefined;
  #ambience: GainNode | undefined;
  #effects: GainNode | undefined;
  #sounds = new Map<string, Promise<AudioBuffer | undefined>>();
  #played = new Map<Effect, number>();
  #looping = false;
  #call: ReturnType<typeof setTimeout> | undefined;

  constructor(volumes: Volumes) {
    this.#volumes = volumes;
  }

  /** Call it from a press or a key. */
  wake(): void {
    if (this.#context) {
      if (this.#context.state !== "running" && !document.hidden) void this.#context.resume();
      return;
    }
    // Lets the player's own music go on, where the browser can (Safari).
    if ("audioSession" in navigator) (navigator.audioSession as { type: string }).type = "ambient";
    const context = new AudioContext();
    this.#context = context;
    this.#ambience = context.createGain();
    this.#ambience.gain.value = 0;
    this.#ambience.connect(context.destination);
    this.#effects = context.createGain();
    this.#effects.gain.value = gainOf(this.#volumes.effects);
    this.#effects.connect(context.destination);
    if (this.#volumes.effects > 0) for (const source of Object.values(EFFECTS)) void this.#load(source);
    this.#surround();
  }

  set volumes(volumes: Volumes) {
    this.#volumes = volumes;
    if (!this.#context) return;
    this.#effects?.gain.setTargetAtTime(gainOf(volumes.effects), this.#context.currentTime, 0.05);
    this.#surround();
  }

  play(effect: Effect): void {
    const context = this.#context;
    if (!context || !this.#effects || this.#volumes.effects === 0 || context.state !== "running") return;
    const asked = context.currentTime;
    if (asked - (this.#played.get(effect) ?? -1) < REPEAT) return;
    this.#played.set(effect, asked);
    void this.#start(EFFECTS[effect], this.#effects, asked);
  }

  /** Silent while the page is out of view. */
  set hidden(hidden: boolean) {
    if (hidden) void this.#context?.suspend();
    else void this.#context?.resume();
  }

  /** Starts the ambience if it isn't running, and sets how loud it is. */
  #surround(): void {
    const { ambience } = this.#volumes;
    if (!this.#context || !this.#ambience) return;
    this.#ambience.gain.setTargetAtTime(gainOf(ambience), this.#context.currentTime, ambience > 0 ? 1.2 : 0.1);
    if (ambience === 0 || this.#looping) return;
    this.#looping = true;
    for (const { source, volume } of LOOPS) void this.#loop(source, volume, this.#ambience);
    this.#callLater();
  }

  #callLater(): void {
    clearTimeout(this.#call);
    this.#call = setTimeout(
      () => {
        const source = CALLS[Math.floor(Math.random() * CALLS.length)];
        const { ambience } = this.#volumes;
        if (source && this.#ambience && ambience > 0 && this.#context?.state === "running") {
          void this.#start(source, this.#ambience);
        }
        this.#callLater();
      },
      (CALL_WAIT + Math.random() * CALL_SPREAD) * 1000,
    );
  }

  async #loop(source: string, volume: number, to: GainNode): Promise<void> {
    const sound = await this.#load(source);
    if (!sound) return;
    const level = to.context.createGain();
    level.gain.value = volume;
    level.connect(to);
    const node = new AudioBufferSourceNode(to.context, {
      buffer: sound,
      loop: true,
      loopStart: LOOP_START,
      loopEnd: LOOP_END,
    });
    node.connect(level);
    node.start(0, LOOP_START);
  }

  /** Plays once. An effect that was `asked` for long ago, while it loaded, comes too late. */
  async #start(source: string, to: GainNode, asked?: number): Promise<void> {
    const sound = await this.#load(source);
    if (!sound || (asked !== undefined && to.context.currentTime - asked > 0.3)) return;
    const node = new AudioBufferSourceNode(to.context, { buffer: sound });
    node.connect(to);
    node.start();
  }

  #load(source: string): Promise<AudioBuffer | undefined> {
    const known = this.#sounds.get(source);
    if (known) return known;
    const loading = (async () => {
      try {
        const response = await fetch(source);
        return await this.#context?.decodeAudioData(await response.arrayBuffer());
      } catch {
        // Try again the next time it is needed.
        this.#sounds.delete(source);
        return undefined;
      }
    })();
    this.#sounds.set(source, loading);
    return loading;
  }
}
