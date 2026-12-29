// SPDX-License-Identifier: GPL-3.0-or-later
// The three documents: the game in progress, the scores and the settings. These check the shape of
// what was stored; src/game checks what it means (a level it knows, a position that fits the puzzle).

import { isFields, isInt, StoredDocument, type DocumentSpec, type Fields, type KeyValue } from "./store";

/** The game in progress (`wyrmkeep.game`). Written after every move and every few seconds. */
export interface SavedGame {
  /** The puzzle whole, so a game resumes without the engine, whatever the generator's version. */
  readonly puzzle: Fields;
  /** The current position, encoded by src/game/saved.ts. */
  readonly position: string;
  /** Positions to undo to, oldest first, encoded the same way. */
  readonly history: readonly string[];
  /** Seconds played, without the hints' penalties. */
  readonly elapsed: number;
  readonly hints: number;
}

const DAY = /^\d{4}-\d{2}-\d{2}$/;

const isDay = (value: unknown): value is string => typeof value === "string" && DAY.test(value);

const isTexts = (value: unknown): value is string[] =>
  Array.isArray(value) && value.every((one) => typeof one === "string");

export const GAME: DocumentSpec<SavedGame | null> = {
  key: "wyrmkeep.game",
  schema: 1,
  defaults: () => null,
  migrations: {},
  parse({ puzzle, position, history, elapsed, hints }: Fields): SavedGame | null {
    if (!isFields(puzzle) || typeof position !== "string" || !isTexts(history)) return null;
    if (!isInt(elapsed) || !isInt(hints)) return null;
    return { puzzle, position, history, elapsed, hints };
  },
};

/** One level's record. Times are final times: playing time plus the hint penalty, in seconds. */
export interface LevelScore {
  readonly solved: number;
  /** Solved without hints. */
  readonly clean: number;
  /** All the final times added up, for the average. */
  readonly totalTime: number;
  /** The best final time, and the hints it took. */
  readonly best: { readonly time: number; readonly hints: number } | null;
}

/** A solved puzzle, for the recent games. */
export interface GameResult {
  readonly level: string;
  readonly seed: number;
  /** The final time, in seconds. */
  readonly time: number;
  readonly hints: number;
  /** The local day it was solved, YYYY-MM-DD. */
  readonly day: string;
  /** It set a new best for its level. */
  readonly best: boolean;
}

/** The scores (`wyrmkeep.scores`). Written when a puzzle is solved. */
export interface Scores {
  readonly levels: Readonly<Record<string, LevelScore>>;
  /** The last results, newest first. */
  readonly recent: readonly GameResult[];
  /** Days in a row with a solved puzzle, up to `last`. */
  readonly streak: { readonly days: number; readonly last: string | null };
}

export const emptyScores = (): Scores => ({ levels: {}, recent: [], streak: { days: 0, last: null } });

function parseLevel(value: unknown): LevelScore | null {
  if (!isFields(value)) return null;
  const { solved, clean, totalTime, best } = value;
  if (!isInt(solved) || !isInt(clean) || !isInt(totalTime)) return null;
  if (best === null) return { solved, clean, totalTime, best: null };
  if (!isFields(best) || !isInt(best.time) || !isInt(best.hints)) return null;
  return { solved, clean, totalTime, best: { time: best.time, hints: best.hints } };
}

function parseResult(value: unknown): GameResult | null {
  if (!isFields(value)) return null;
  const { level, seed, time, hints, day, best } = value;
  if (typeof level !== "string" || !isInt(seed) || !isInt(time) || !isInt(hints) || !isDay(day)) return null;
  if (typeof best !== "boolean") return null;
  return { level, seed, time, hints, day, best };
}

export const SCORES: DocumentSpec<Scores> = {
  key: "wyrmkeep.scores",
  schema: 1,
  defaults: emptyScores,
  migrations: {},
  // A bad entry is dropped, and the rest kept.
  parse(f: Fields): Scores {
    const levels: Record<string, LevelScore> = {};
    if (isFields(f.levels))
      for (const [level, value] of Object.entries(f.levels)) {
        const score = parseLevel(value);
        if (score) levels[level] = score;
      }
    const recent = Array.isArray(f.recent) ? f.recent.map(parseResult).filter((r): r is GameResult => r !== null) : [];
    const s = f.streak;
    const streak =
      isFields(s) && isInt(s.days) && (s.last === null || isDay(s.last))
        ? { days: s.days, last: s.last }
        : { days: 0, last: null };
    return { levels, recent, streak };
  },
};

/** The settings (`wyrmkeep.settings`). Written when one changes. */
export interface Settings {
  /** "en" or "hu"; null follows the browser's language. */
  readonly language: string | null;
  /** Fire, smoke and movement; null follows the system's reduced motion setting. */
  readonly effects: boolean | null;
  /** Dots on the squares that dragons guard. */
  readonly dots: boolean;
  readonly muted: boolean;
  /** Volumes, from 0 to 1. The master volume is over all the others. */
  readonly masterVolume: number;
  readonly effectsVolume: number;
  readonly musicVolume: number;
  readonly ambienceVolume: number;
  readonly fireVolume: number;
}

const DEFAULTS: Settings = {
  language: null,
  effects: null,
  dots: true,
  muted: false,
  masterVolume: 1,
  effectsVolume: 0.8,
  // In balance when they are the same (src/audio/player.ts).
  musicVolume: 0.6,
  ambienceVolume: 0.6,
  fireVolume: 0.6,
};

const volume = (value: unknown, otherwise: number): number =>
  typeof value === "number" && value >= 0 && value <= 1 ? value : otherwise;

export const SETTINGS: DocumentSpec<Settings> = {
  key: "wyrmkeep.settings",
  schema: 1,
  defaults: () => DEFAULTS,
  migrations: {},
  // A bad setting falls back to its default, and the others are kept.
  parse: (f: Fields): Settings => ({
    language: typeof f.language === "string" ? f.language : DEFAULTS.language,
    effects: typeof f.effects === "boolean" ? f.effects : DEFAULTS.effects,
    dots: typeof f.dots === "boolean" ? f.dots : DEFAULTS.dots,
    muted: typeof f.muted === "boolean" ? f.muted : DEFAULTS.muted,
    masterVolume: volume(f.masterVolume, DEFAULTS.masterVolume),
    effectsVolume: volume(f.effectsVolume, DEFAULTS.effectsVolume),
    musicVolume: volume(f.musicVolume, DEFAULTS.musicVolume),
    fireVolume: volume(f.fireVolume, DEFAULTS.fireVolume),
    ambienceVolume: volume(f.ambienceVolume, DEFAULTS.ambienceVolume),
  }),
};

export interface Documents {
  readonly game: StoredDocument<SavedGame | null>;
  readonly scores: StoredDocument<Scores>;
  readonly settings: StoredDocument<Settings>;
}

/** The three documents in a store: localStorage in the app, a stand-in in tests. */
export const openDocuments = (store: KeyValue | null): Documents => ({
  game: new StoredDocument(GAME, store),
  scores: new StoredDocument(SCORES, store),
  settings: new StoredDocument(SETTINGS, store),
});
