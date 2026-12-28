// SPDX-License-Identifier: GPL-3.0-or-later
// The torches' crackle, made in the browser. Each snap is a click that rings for a few thousandths of a
// second, with silence around it: as an MP3, such short sounds come with a hiss.

/** How many different snaps there are. */
const KINDS = 28;
/** Seconds that are planned ahead at a time. */
const AHEAD = 2;

export interface Snap {
  /** Seconds from the start. */
  at: number;
  kind: number;
  loud: number;
  /** From -1, the left torch, to 1, the right one. */
  side: number;
}

/** One snap. A few are deep pops, most are small and bright. */
export function snap(kind: number, rate: number, random: () => number): Float32Array<ArrayBuffer> {
  const deep = kind % 7 === 0;
  const rings = Array.from({ length: deep ? 4 : 3 }, (_, i) => ({
    pitch: deep && i < 2 ? 280 + random() * 420 : 1100 + random() * 3600,
    fade: deep && i < 2 ? 0.005 + random() * 0.006 : 0.0006 + random() * 0.0022,
    loud: 0.4 + random() * 0.6,
  }));
  const out = new Float32Array(Math.floor(rate * (deep ? 0.07 : 0.022)));
  let peak = 0;
  for (let i = 0; i < out.length; i++) {
    const t = i / rate;
    let sum = 0;
    for (const { pitch, fade, loud } of rings) sum += loud * Math.sin(2 * Math.PI * pitch * t) * Math.exp(-t / fade);
    out[i] = sum;
    peak = Math.max(peak, Math.abs(sum));
  }
  return out.map((value) => value / (peak || 1));
}

/** The snaps of the next `length` seconds: single ones, and now and then a flurry as a splinter gives way. */
export function plan(length: number, random: () => number): Snap[] {
  const snaps: Snap[] = [];
  const add = (at: number, most: number, side: number) => {
    // Many quiet ones and few loud ones.
    snaps.push({ at, kind: Math.floor(random() * KINDS), loud: most * (0.08 + 0.92 * random() ** 3), side });
  };
  const wait = (perSecond: number) => -Math.log(1 - random()) / perSecond;
  const side = () => (random() < 0.5 ? -1 : 1) * 0.45;
  for (let at = wait(3.5); at < length; at += wait(3.5)) add(at, 0.6, side());
  for (let at = wait(0.45); at < length; at += wait(0.45)) {
    const torch = side();
    const count = 3 + Math.floor(random() * 6);
    for (let i = 0, when = at; i < count; i++, when += 0.012 + random() * 0.07) add(when, 1, torch);
  }
  return snaps;
}

/** Crackles for as long as the page lives. `audible` says whether it is worth it now. */
export function crackle(to: AudioNode, audible: () => boolean, random: () => number = Math.random): void {
  const { context } = to;
  const kinds = Array.from({ length: KINDS }, (_, kind) => {
    const samples = snap(kind, context.sampleRate, random);
    const buffer = new AudioBuffer({ length: samples.length, sampleRate: context.sampleRate });
    buffer.copyToChannel(samples, 0);
    return buffer;
  });
  const torches = new Map(
    [-0.45, 0.45].map((pan) => {
      const torch = new StereoPannerNode(context, { pan });
      torch.connect(to);
      return [pan, torch] as const;
    }),
  );
  let planned = context.currentTime;
  const more = () => {
    // After a pause, or silence, it begins again from now.
    planned = Math.max(planned, context.currentTime);
    if (!audible() || planned > context.currentTime + AHEAD) return;
    for (const { at, kind, loud, side } of plan(AHEAD, random)) {
      const torch = torches.get(side);
      if (!torch) continue;
      const node = new AudioBufferSourceNode(context, {
        buffer: kinds[kind] ?? null,
        playbackRate: 0.85 + random() * 0.35,
      });
      node.connect(new GainNode(context, { gain: loud })).connect(torch);
      node.start(planned + at);
    }
    planned += AHEAD;
  };
  more();
  setInterval(more, (AHEAD * 1000) / 2);
}
