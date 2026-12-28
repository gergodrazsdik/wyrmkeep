// SPDX-License-Identifier: GPL-3.0-or-later
// The settings, saved as soon as one changes, and the texts in the chosen language.

import type { Volumes } from "../audio/player";
import { catalogues, languages, pickLanguage, type Catalogue, type Language } from "../i18n/messages";
import type { Settings } from "../storage";
import { docs } from "./docs";

const calm = matchMedia("(prefers-reduced-motion: reduce)");

class Prefs {
  #saved = $state.raw<Settings>(docs.settings.read());

  /** The language chosen in Settings, else the browser's first one that the game speaks. */
  readonly language: Language = $derived(
    languages.find((each) => each === this.#saved.language) ?? pickLanguage(navigator.languages),
  );
  readonly m: Catalogue = $derived(catalogues[this.language]);
  /** Fire, smoke and movement: as chosen, else as the system's reduced motion setting has it. */
  readonly effects: boolean = $derived(this.#saved.effects ?? !calm.matches);
  readonly dots: boolean = $derived(this.#saved.dots);
  readonly volumes: Volumes = $derived({
    effects: this.#saved.effectsVolume,
    music: this.#saved.musicVolume,
    ambience: this.#saved.ambienceVolume,
    fire: this.#saved.fireVolume,
  });

  change(change: Partial<Settings>): void {
    this.#saved = { ...this.#saved, ...change };
    docs.settings.write(this.#saved);
  }
}

export const prefs = new Prefs();
