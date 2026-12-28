// SPDX-License-Identifier: GPL-3.0-or-later
// The lute player: a tune, a long rest, and another tune.

import { hall, pluck } from "./lute";
import { lengthOf, perform, TUNES, type Tune } from "./tunes";

/** Seconds of rest between tunes: at least, and up to this many more. */
const REST = 40;
const REST_SPREAD = 60;

export class Music {
  readonly #context: BaseAudioContext;
  readonly #dry: GainNode;
  readonly #notes = new Map<number, AudioBuffer>();
  readonly #random: () => number;

  constructor(context: BaseAudioContext, to: AudioNode, random: () => number = Math.random) {
    this.#context = context;
    this.#random = random;
    // The belly of the lute: warm, without the string's edge.
    const body = new BiquadFilterNode(context, { type: "peaking", frequency: 240, Q: 0.8, gain: 5 });
    const edge = new BiquadFilterNode(context, { type: "lowpass", frequency: 3800, Q: 0.3 });
    const room = new ConvolverNode(context, { buffer: hall(context, random) });
    const wet = new GainNode(context, { gain: 0.5 });
    this.#dry = new GainNode(context, { gain: 0.8 });
    this.#dry.connect(body).connect(edge).connect(to);
    edge.connect(room).connect(wet).connect(to);
  }

  /** Makes the tune's notes, one at a time with a break after each, so the page never stops for them. */
  async prepare(tune: Tune): Promise<void> {
    for (const pitch of new Set(perform(tune, this.#random).map((note) => note.pitch))) {
      if (this.#notes.has(pitch)) continue;
      this.#note(pitch);
      await new Promise((done) => setTimeout(done, 20));
    }
  }

  /** Plays a tune from this moment on, and returns the moment it ends. */
  play(tune: Tune, from: number): number {
    for (const { pitch, at, loud } of perform(tune, this.#random)) {
      const string = new AudioBufferSourceNode(this.#context, { buffer: this.#note(pitch) });
      string.connect(new GainNode(this.#context, { gain: loud })).connect(this.#dry);
      string.start(from + at);
    }
    return from + lengthOf(tune) * 2 * tune.beat + 3;
  }

  #note(pitch: number): AudioBuffer {
    let note = this.#notes.get(pitch);
    if (!note) {
      const samples = pluck(pitch, this.#context.sampleRate, this.#random);
      note = new AudioBuffer({ length: samples.length, sampleRate: this.#context.sampleRate });
      note.copyToChannel(samples, 0);
      this.#notes.set(pitch, note);
    }
    return note;
  }
}

/** The tune after this one, and the rest before it in seconds. */
export function nextTune(last: number, random: () => number): { index: number; rest: number } {
  const step = 1 + Math.floor(random() * (TUNES.length - 1));
  return { index: (last + step) % TUNES.length, rest: REST + random() * REST_SPREAD };
}
