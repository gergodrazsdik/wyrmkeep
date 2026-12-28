// SPDX-License-Identifier: GPL-3.0-or-later
// The message catalogues: every piece of UI text is a key here, in both languages (AGENTS.md).

export const languages = ["en", "hu"] as const;
export type Language = (typeof languages)[number];

const en = {
  "app.name": "Wyrmkeep",
  "app.title": "Wyrmkeep · a dragon puzzle without guessing",
  "placeholder.tagline": "One dragon in every row, column and chamber.",
  "placeholder.status": "The castle is still being built. Come back soon.",
};

export type Catalogue = Record<keyof typeof en, string>;

const hu: Catalogue = {
  "app.name": "Wyrmkeep",
  "app.title": "Wyrmkeep · sárkányos fejtörő találgatás nélkül",
  "placeholder.tagline": "Minden sorban, oszlopban és teremben egyetlen sárkány.",
  "placeholder.status": "A vár még épül. Nézz vissza később!",
};

export const catalogues: Record<Language, Catalogue> = { en, hu };

/** The first of the browser's languages that the game speaks, else English. */
export function pickLanguage(preferred: readonly string[]): Language {
  for (const tag of preferred) {
    const base = tag.toLowerCase().split("-")[0];
    const match = languages.find((language) => language === base);
    if (match) return match;
  }
  return "en";
}
