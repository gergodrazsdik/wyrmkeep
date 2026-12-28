// SPDX-License-Identifier: GPL-3.0-or-later
// The torches' crackle: passages of one recording of a real fire (art/fire.py), each from another place
// and at a slightly different speed, so the few seconds don't come back in the same order.

/** Seconds over which a passage fades into the next one. */
const FADE = 0.4;
/** Seconds that are planned ahead. */
const AHEAD = 2;

/** A part of the recording: where it begins, how many of its seconds it lasts, and how fast it plays. */
export interface Passage {
  from: number;
  lasts: number;
  speed: number;
}

/** Another passage of a recording this many seconds long, not from where the last one began. */
export function passage(length: number, last: number, random: () => number): Passage {
  const lasts = length * (0.3 + random() * 0.25);
  const room = length - lasts;
  // From its beginning and from later on, in turn, at least a tenth of the recording apart.
  const from = last < length * 0.25 ? length * 0.3 + random() * (room - length * 0.3) : random() * length * 0.2;
  return { from, lasts, speed: 0.94 + random() * 0.12 };
}

/** Burns for as long as the page lives. `audible` says whether it is worth it now. */
export function burn(to: AudioNode, buffer: AudioBuffer, audible: () => boolean): void {
  const { context } = to;
  let next = context.currentTime;
  let last = 0;
  const more = () => {
    // After silence it begins again from now.
    next = Math.max(next, context.currentTime);
    while (audible() && next < context.currentTime + AHEAD) {
      const { from, lasts, speed } = passage(buffer.duration, last, Math.random);
      const end = next + lasts / speed;
      const level = new GainNode(context, { gain: 0 });
      level.gain.setValueAtTime(0, next);
      level.gain.linearRampToValueAtTime(1, next + FADE);
      level.gain.setValueAtTime(1, end - FADE);
      level.gain.linearRampToValueAtTime(0, end);
      const source = new AudioBufferSourceNode(context, { buffer, playbackRate: speed });
      source.connect(level).connect(to);
      source.start(next, from, lasts);
      last = from;
      next = end - FADE;
    }
  };
  more();
  setInterval(more, 1000);
}
