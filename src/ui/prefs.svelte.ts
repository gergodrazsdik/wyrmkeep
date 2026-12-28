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
  /** Muted, or the master volume all the way down. */
  readonly silent: boolean = $derived(this.#saved.muted || this.#saved.masterVolume === 0);
  /** As the sliders stand. */
  readonly volumes: Volumes = $derived({
    master: this.#saved.masterVolume,
    effects: this.#saved.effectsVolume,
    music: this.#saved.musicVolume,
    ambience: this.#saved.ambienceVolume,
    fire: this.#saved.fireVolume,
  });

  mute(muted: boolean): void {
    // Sound that is turned on has to be heard.
    this.change(muted || this.#saved.masterVolume > 0 ? { muted } : { muted, masterVolume: 0.5 });
  }

  change(change: Partial<Settings>): void {
    this.#saved = { ...this.#saved, ...change };
    docs.settings.write(this.#saved);
  }
}

export const prefs = new Prefs();
