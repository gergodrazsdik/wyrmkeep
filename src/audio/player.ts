// SPDX-License-Identifier: GPL-3.0-or-later
// Plays the sounds. Browsers allow sound only after the player has done something, so nothing is
// loaded or played before the first press or key. A sound that can't be loaded stays silent.

import { burn } from "./fire";
import { Music, nextTune } from "./music";
import { EFFECTS, FAR_DRAGONS, FIRE, HUMS, LOOP_START, OWL, WIND, type Effect, type Loop } from "./sounds";
import { TUNES } from "./tunes";

/** How loud each kind of sound is, from 0 to 1. */
export interface Volumes {
  /** Over all the others. */
  master: number;
  /** What the board does. */
  effects: number;
  /** The lute. */
  music: number;
  /** The night around the keep: wind, a hum, and calls from far away. */
  ambience: number;
  /** The torches on the wall. */
  fire: number;
}
type Channel = Exclude<keyof Volumes, "master">;
const CHANNELS = ["effects", "music", "ambience", "fire"] as const satisfies readonly Channel[];

/** Seconds between far calls, and between the hum's harmonies: at least, and up to this many more. */
const CALL = [18, 27] as const;
const HARMONY = [10, 5] as const;
/** Seconds between changes of the wind's strength. Half the time it is so weak that a gust passes almost unheard. */
const GUST = [10, 12] as const;
const CALM_AIR = 0.3;
/** The hum steps back while the lute plays, and gets there this many seconds before it. */
const HUM_UNDER_TUNE = 0.3;
const HUM_AHEAD = 3;
/** A far call is this much louder than its file, to be heard over the fire, and the hum steps back for it. */
const CALL_GAIN = 2;
const HUM_UNDER_CALL = 0.5;
const CALL_LASTS = 4;
/**
 * The crackle against its recording, and the lute against its strings, so that music, night and fire are
 * in balance with their sliders at the same place.
 */
const FIRE_GAIN = 0.255;
const LUTE_GAIN = 0.36;
/** The lute steps back when a puzzle is solved, for this many seconds. */
const LUTE_UNDER_CHOIR = 0.08;
const CHOIR = 4.2;
/** The first tune comes soon after the first press, with less time for the hum, which is only beginning itself. */
const FIRST_TUNE = 0.5;
const FIRST_AHEAD = 1;
/** Seconds until a tune that couldn't begin is tried again. */
const RETRY = 1;
/** The same effect again sooner than this, in seconds, is left out: a fast stroke over many squares. */
const REPEAT = 0.07;
/** An effect that isn't loaded this many seconds after its move comes too late. A new puzzle's may: it can be the first press's. */
const LATE = 0.3;
const LATE_NEW = 2;

/** Loudness as the ear hears it: halfway on the slider sounds about half as loud. */
const gainOf = (volume: number) => volume ** 2;

/** The call after `last`: the owl every other time, and never the same dragon twice in a row. */
export function nextCall(last: { owl: boolean; dragon: number }, random: () => number): typeof last {
  if (!last.owl) return { owl: true, dragon: last.dragon };
  const step = 1 + Math.floor(random() * (FAR_DRAGONS.length - 1));
  return { owl: false, dragon: (last.dragon + step) % FAR_DRAGONS.length };
}

/** Where a far call comes from: -1 is all the way left, 1 all the way right, and never straight ahead. */
export const directionOf = (random: () => number): number => (random() < 0.5 ? -1 : 1) * (0.3 + random() * 0.65);

/** Everything that exists once sound is allowed. */
interface Stage {
  context: AudioContext;
  master: GainNode;
  /** Between the lute and its channel, to turn it down for a while. */
  lute: GainNode;
  channels: Record<Channel, GainNode>;
}

export class Player {
  #volumes: Volumes;
  #stage: Stage | undefined;
  #sounds = new Map<string, Promise<AudioBuffer | undefined>>();
  #played = new Map<Effect, number>();
  #turns = new Map<Effect, number>();
  /** The channels whose endless sounds have begun. */
  #begun = new Set<Channel>();
  #music: Music | undefined;
  #hums: GainNode[] = [];
  #harmony = 0;
  /** When the tune that plays ends, on the context's clock. */
  #tuneEnds = 0;

  constructor(volumes: Volumes) {
    this.#volumes = volumes;
  }

  /** Call it from a press or a key. */
  wake(): void {
    if (this.#stage) {
      if (this.#stage.context.state !== "running" && !document.hidden) void this.#stage.context.resume();
      return;
    }
    // Lets the player's own music go on, where the browser can (Safari).
    if ("audioSession" in navigator) (navigator.audioSession as { type: string }).type = "ambient";
    const context = new AudioContext();
    // Many sounds at once are held back a little, because past full scale they would crackle.
    const limiter = new DynamicsCompressorNode(context, {
      threshold: -8,
      knee: 6,
      ratio: 14,
      attack: 0.002,
      release: 0.2,
    });
    const master = new GainNode(context, { gain: gainOf(this.#volumes.master) });
    limiter.connect(master).connect(context.destination);
    const channel = (gain: number) => {
      const node = new GainNode(context, { gain });
      node.connect(limiter);
      return node;
    };
    const channels = {
      effects: channel(gainOf(this.#volumes.effects)),
      music: channel(0),
      ambience: channel(0),
      fire: channel(0),
    };
    const lute = new GainNode(context);
    lute.connect(new GainNode(context, { gain: LUTE_GAIN })).connect(channels.music);
    this.#stage = { context, master, lute, channels };
    this.#follow(this.#stage);
  }

  set volumes(volumes: Volumes) {
    this.#volumes = volumes;
    if (this.#stage) this.#follow(this.#stage);
  }

  play(effect: Effect): void {
    if (!this.#stage || this.#volumes.master * this.#volumes.effects === 0) return;
    const { context, channels, lute } = this.#stage;
    // A new puzzle's sound waits for a context that is only starting.
    if (context.state !== "running" && (effect !== "new" || document.hidden)) return;
    const asked = context.currentTime;
    if (asked - (this.#played.get(effect) ?? -1) < REPEAT) return;
    this.#played.set(effect, asked);
    const versions: readonly string[] = EFFECTS[effect];
    const turn = this.#turns.get(effect) ?? 0;
    this.#turns.set(effect, turn + 1);
    const source = versions[turn % versions.length];
    if (source) void this.#start(source, channels.effects, asked + (effect === "new" ? LATE_NEW : LATE));
    if (effect === "solved") {
      // The choir and the bells are in no tune's key.
      lute.gain.cancelScheduledValues(asked);
      lute.gain.setTargetAtTime(LUTE_UNDER_CHOIR, asked, 0.15);
      lute.gain.setTargetAtTime(1, asked + CHOIR, 1);
    }
  }

  /** Silent while the page is out of view. */
  set hidden(hidden: boolean) {
    if (hidden) void this.#stage?.context.suspend();
    else void this.#stage?.context.resume();
  }

  /** Sets every channel's volume, and begins a channel the first time it can be heard. */
  #follow({ context, master, lute, channels }: Stage): void {
    const all = this.#volumes.master;
    master.gain.setTargetAtTime(gainOf(all), context.currentTime, 0.05);
    for (const channel of CHANNELS) {
      const volume = this.#volumes[channel];
      const slowly = !this.#begun.has(channel) && channel !== "effects";
      channels[channel].gain.setTargetAtTime(gainOf(volume), context.currentTime, slowly ? 1.2 : 0.08);
      if (all * volume === 0 || this.#begun.has(channel)) continue;
      this.#begun.add(channel);
      this.#begin(channel, channel === "music" ? lute : channels[channel]);
    }
  }

  #begin(channel: Channel, to: GainNode): void {
    if (channel === "effects") {
      for (const versions of Object.values(EFFECTS)) for (const source of versions) void this.#load(source);
    } else if (channel === "fire") {
      const crackle = new GainNode(to.context, { gain: FIRE_GAIN });
      crackle.connect(to);
      void this.#load(FIRE).then((fire) => {
        if (fire) burn(crackle, fire, () => this.#audible("fire"));
      });
    } else if (channel === "ambience") {
      const gusts = new GainNode(to.context, { gain: CALM_AIR });
      gusts.connect(to);
      void this.#loop(WIND, gusts);
      this.#every(GUST, () => {
        gusts.gain.setTargetAtTime(
          Math.random() < 0.5 ? CALM_AIR : 0.6 + Math.random() * 0.4,
          to.context.currentTime,
          2.5,
        );
      });
      const under = new GainNode(to.context);
      under.connect(to);
      this.#hum(under);
      const calls = new GainNode(to.context, { gain: CALL_GAIN });
      calls.connect(to);
      let call = { owl: Math.random() < 0.5, dragon: 0 };
      this.#every(CALL, () => {
        if (!this.#audible("ambience")) return;
        call = nextCall(call, Math.random);
        const source = call.owl ? OWL : FAR_DRAGONS[call.dragon];
        if (!source) return;
        const from = new StereoPannerNode(to.context, { pan: directionOf(Math.random) });
        from.connect(calls);
        void this.#start(source, from);
        const now = to.context.currentTime;
        under.gain.setTargetAtTime(HUM_UNDER_CALL, now, 0.3);
        under.gain.setTargetAtTime(1, now + CALL_LASTS, 1);
      });
    } else {
      this.#playTune(to, Math.floor(Math.random() * TUNES.length), FIRST_TUNE, FIRST_AHEAD);
    }
  }

  /** The hum goes from one harmony to the next. */
  #hum(to: GainNode): void {
    this.#hums = HUMS.map((hum) => {
      const level = new GainNode(to.context, { gain: 0 });
      level.connect(to);
      void this.#loop(hum, level);
      return level;
    });
    this.#moveHum(to.context.currentTime);
    this.#every(HARMONY, () => {
      if (!this.#audible("ambience")) return;
      this.#harmony = (this.#harmony + 1) % HUMS.length;
      this.#moveHum(to.context.currentTime);
    });
  }

  /** While the lute plays, the hum is quieter and stays on the first harmony, the lute's own. */
  #moveHum(now: number): void {
    const tune = this.#tuneEnds > now;
    if (tune) this.#harmony = 0;
    for (const [i, { gain }] of this.#hums.entries()) {
      gain.setTargetAtTime(i !== this.#harmony ? 0 : tune ? HUM_UNDER_TUNE : 1, now, tune ? 0.9 : 2);
    }
  }

  #playTune(to: GainNode, index: number, rest: number, ahead = HUM_AHEAD): void {
    setTimeout(() => void this.#tryTune(to, index, ahead), rest * 1000);
  }

  async #tryTune(to: GainNode, index: number, ahead: number): Promise<void> {
    const { context } = to;
    const tune = TUNES[index];
    // Not in silence, nor over the last tune, which waits while the page is out of view.
    const free = () => this.#audible("music") && this.#tuneEnds <= context.currentTime;
    if (tune && free()) {
      this.#music ??= new Music(context, to);
      await this.#music.prepare(tune);
      if (free()) {
        this.#tuneEnds = this.#music.play(tune, context.currentTime + ahead);
        this.#moveHum(context.currentTime);
        const next = nextTune(index, Math.random);
        this.#playTune(to, next.index, this.#tuneEnds - context.currentTime + next.rest);
        return;
      }
    }
    this.#playTune(to, index, RETRY, ahead);
  }

  #audible(channel: Channel): boolean {
    return this.#volumes.master * this.#volumes[channel] > 0 && this.#stage?.context.state === "running";
  }

  #every([least, more]: readonly [number, number], act: () => void): void {
    setTimeout(
      () => {
        act();
        this.#every([least, more], act);
      },
      (least + Math.random() * more) * 1000,
    );
  }

  async #loop({ source, volume, length }: Loop, to: GainNode): Promise<void> {
    const buffer = await this.#load(source);
    if (!buffer) return;
    const loopEnd = LOOP_START + length;
    const node = new AudioBufferSourceNode(to.context, { buffer, loop: true, loopStart: LOOP_START, loopEnd });
    node.connect(new GainNode(to.context, { gain: volume })).connect(to);
    node.start(0, LOOP_START);
  }

  /** Plays once, unless it is loaded only after the moment `latest`. */
  async #start(source: string, to: AudioNode, latest = Infinity): Promise<void> {
    const buffer = await this.#load(source);
    if (!buffer || to.context.currentTime > latest) return;
    const node = new AudioBufferSourceNode(to.context, { buffer });
    node.connect(to);
    node.start();
  }

  #load(source: string): Promise<AudioBuffer | undefined> {
    const known = this.#sounds.get(source);
    if (known) return known;
    const loading = (async () => {
      try {
        const response = await fetch(source);
        return await this.#stage?.context.decodeAudioData(await response.arrayBuffer());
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
