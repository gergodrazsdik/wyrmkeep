// SPDX-License-Identifier: GPL-3.0-or-later
// A lute made of arithmetic: a short burst of noise runs round and round a loop as long as one wave of
// the note and loses its edge on the way, as a plucked string does (Karplus and Strong's method).

/** How long a note rings, in seconds. */
const RING = 2.6;
/** Where the finger plucks, as a part of the string. */
const FINGER = 0.17;

const wave = (pitch: number) => 261.63 * 2 ** (pitch / 12);

/** One plucked note. */
export function pluck(pitch: number, rate: number, random: () => number): Float32Array<ArrayBuffer> {
  const period = rate / wave(pitch);
  // The averaging below takes half a sample, and the all-pass filter the fraction that is left.
  const whole = Math.floor(period - 0.6);
  const fraction = period - 0.5 - whole;
  const pass = (1 - fraction) / (1 + fraction);
  const string = new Float32Array(whole);
  let soft = 0;
  for (let i = 0; i < whole; i++) string[i] = soft += (random() * 2 - 1 - soft) * 0.45;
  const plucked = string.map((value, i) => value - (string[(i + Math.round(whole * FINGER)) % whole] ?? 0));
  // Low strings ring longer.
  const loss = 0.001 ** (period / rate / (RING * (pitch < -5 ? 1.25 : 0.9)));
  const out = new Float32Array(Math.floor(rate * RING));
  let before = 0;
  let passedIn = 0;
  let passedOut = 0;
  let peak = 0;
  for (let i = 0; i < out.length; i++) {
    const at = i % whole;
    const now = plucked[at] ?? 0;
    out[i] = now;
    peak = Math.max(peak, Math.abs(now));
    const worn = loss * (now * 0.5 + before * 0.5);
    before = now;
    passedOut = pass * worn + passedIn - pass * passedOut;
    passedIn = worn;
    plucked[at] = passedOut;
  }
  const end = rate * 0.3;
  return out.map((value, i) => (value / (peak || 1)) * Math.min(1, i / 40, (out.length - i) / end));
}

/** The echo of a stone hall, for a ConvolverNode. */
export function hall(context: BaseAudioContext, random: () => number): AudioBuffer {
  const length = 2.2;
  const buffer = context.createBuffer(2, Math.floor(context.sampleRate * length), context.sampleRate);
  for (const side of [0, 1]) {
    let dull = 0;
    const echo = buffer.getChannelData(side);
    for (let i = 0; i < echo.length; i++) {
      const t = i / echo.length;
      // The high frequencies die away first.
      dull += (random() * 2 - 1 - dull) * (0.5 - 0.42 * t);
      echo[i] = i < context.sampleRate * 0.015 ? 0 : dull * Math.exp(-6 * t);
    }
  }
  return buffer;
}
