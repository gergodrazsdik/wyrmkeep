// SPDX-License-Identifier: GPL-3.0-or-later
// The tunes the lute plays. Two are traditional English melodies, centuries old and in the public
// domain; the arrangements, and the third tune, are the game's own. All are in D, like the hum.

/** A note and how long it lasts, in beats. */
export interface Note {
  /** Semitones above middle C. */
  pitch: number;
  start: number;
  beats: number;
}

export interface Tune {
  name: string;
  /** Seconds. */
  beat: number;
  /** Beats before the first whole bar. */
  pickup: number;
  /** Bars are three beats long, separated by "|". A note is its name, its octave and its beats: "c#4*1.5". */
  melody: string;
  /** The bass note of every bar. */
  bass: string;
}

export const TUNES: readonly Tune[] = [
  {
    name: "Scarborough Fair",
    beat: 0.6,
    pickup: 0,
    melody: `d4*2 d4 | a4*2 a4 | e4*1.5 f4*.5 e4 | d4*3 | r a4 c5 | d5*2 c5 | a4 b4 g4 | a4*3 |
      r*2 d5 | d5*2 d5 | c5*2 a4 | a4 g4 f4 | e4 c4*2 | r*3 | d4*2 a4 | g4*2 f4 | e4 d4 c4 | d4*3 | r*3`,
    bass: "d3 d3 c3 d3 f3 d3 g2 d3 d3 d3 f3 d3 c3 c3 d3 c3 a2 d3 d3",
  },
  {
    name: "Greensleeves",
    beat: 0.4,
    pickup: 1,
    melody: `d4 | f4*2 g4 | a4*1.5 b4*.5 a4 | g4*2 e4 | c4*1.5 d4*.5 e4 | f4*2 d4 | d4*1.5 c#4*.5 d4 | e4*2 c#4 |
      a3*2 d4 | f4*2 g4 | a4*1.5 b4*.5 a4 | g4*2 e4 | c4*1.5 d4*.5 e4 | f4*1.5 e4*.5 d4 | c#4*1.5 b3*.5 c#4 |
      d4*3 | r*3 | c5*3 | c5*1.5 b4*.5 a4 | g4*2 e4 | c4*1.5 d4*.5 e4 | f4*2 d4 | d4*1.5 c#4*.5 d4 | e4*2 c#4 |
      a3*3 | c5*3 | c5*1.5 b4*.5 a4 | g4*2 e4 | c4*1.5 d4*.5 e4 | f4*1.5 e4*.5 d4 | c#4*1.5 b3*.5 c#4 | d4*3 | r*3`,
    bass: "d3 d3 c3 c3 d3 d3 a2 a2 d3 d3 c3 c3 d3 a2 d3 d3 f3 f3 c3 c3 d3 d3 a2 a2 f3 f3 c3 c3 d3 a2 d3 d3",
  },
  {
    name: "The keep at night",
    beat: 0.68,
    pickup: 0,
    melody: `a4*2 f4 | g4*2 e4 | f4 e4 d4 | a3*3 | d4*2 f4 | a4*2 c5 | b4 g4 a4 | a4*3 |
      d5*2 c5 | a4 b4 a4 | g4*2 e4 | f4*3 | e4 f4 g4 | e4*2 c4 | d4*3 | r*3`,
    bass: "d3 c3 d3 a2 d3 f3 g2 d3 d3 f3 c3 d3 a2 c3 d3 d3",
  },
];

const STEPS: Readonly<Record<string, number>> = { c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11 };

/** Reads notes one after another. "r" is a rest. */
export function readNotes(text: string): Note[] {
  const notes: Note[] = [];
  let start = 0;
  for (const word of text.split(/[\s|]+/).filter(Boolean)) {
    const [, name = "", sharp, octave, length] = /^([a-gr])(#?)(\d?)(?:\*([\d.]+))?$/.exec(word) ?? [];
    if (!name) throw new Error(`not a note: ${word}`);
    const beats = Number(length ?? 1);
    if (name !== "r") {
      notes.push({ pitch: (STEPS[name] ?? 0) + (sharp ? 1 : 0) + (Number(octave) - 4) * 12, start, beats });
    }
    start += beats;
  }
  return notes;
}

/** How many beats a tune has. */
export const lengthOf = ({ pickup, bass }: Tune): number => pickup + readNotes(bass).length * 3;

/** A note as the player plays it: when, in seconds from the start, and how loud. */
export interface Played {
  pitch: number;
  at: number;
  loud: number;
}

/**
 * The tune twice: first with a bass note for each bar, then with broken fifths and octaves under it.
 * No two notes are quite even, as from a hand.
 */
export function perform(tune: Tune, random: () => number): Played[] {
  const melody = readNotes(tune.melody);
  const bass = readNotes(tune.bass);
  const beats = lengthOf(tune);
  const played: Played[] = [];
  const pluck = (pitch: number, beat: number, loud: number) => {
    // It slows down at the very end.
    const late = Math.max(0, beat - (beats * 2 - 6)) ** 2 * 0.012;
    const at = (beat + late) * tune.beat + random() * 0.022;
    played.push({ pitch, at, loud: loud * (0.85 + random() * 0.3) });
  };
  for (const round of [0, 1]) {
    const from = round * beats;
    for (const { pitch, start } of melody) pluck(pitch, from + start, (start - tune.pickup) % 3 === 0 ? 1 : 0.8);
    for (const [bar, { pitch }] of bass.entries()) {
      const at = from + tune.pickup + bar * 3;
      pluck(pitch, at, 0.6);
      if (round === 1) {
        pluck(pitch + 7, at + 1, 0.32);
        pluck(pitch + 12, at + 2, 0.34);
      }
    }
  }
  return played.sort((a, b) => a.at - b.at);
}
