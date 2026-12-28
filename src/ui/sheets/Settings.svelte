<!-- SPDX-License-Identifier: GPL-3.0-or-later -->
<!-- Settings. Each one is saved as it changes. -->
<script lang="ts">
  import { languages } from "../../i18n/messages";
  import Page from "../components/Page.svelte";
  import Share from "../components/Share.svelte";
  import { prefs } from "../prefs.svelte";
  import { router } from "../router.svelte";
  import { player } from "../sound";

  const m = $derived(prefs.m);
</script>

<Page title={m["nav.settings"]}>
  <section class="leaf" aria-labelledby="language">
    <h2 id="language">{m["settings.language"]}</h2>
    <div class="languages" role="group" aria-labelledby="language">
      {#each languages as language (language)}
        <button
          lang={language}
          aria-pressed={prefs.language === language}
          onclick={() => {
            prefs.change({ language });
          }}
        >
          {m[`language.${language}`]}
        </button>
      {/each}
    </div>
  </section>

  <section class="leaf" aria-labelledby="board">
    <h2 id="board">{m["settings.board"]}</h2>
    <label>
      <input
        type="checkbox"
        checked={prefs.effects}
        onchange={(event) => {
          prefs.change({ effects: event.currentTarget.checked });
        }}
      />
      {m["settings.effects"]}
    </label>
    <label>
      <input
        type="checkbox"
        checked={prefs.dots}
        onchange={(event) => {
          prefs.change({ dots: event.currentTarget.checked });
        }}
      />
      {m["settings.dots"]}
    </label>
  </section>

  <section class="leaf" aria-labelledby="sound">
    <h2 id="sound">{m["settings.sound"]}</h2>
    <div class="volumes">
      <label for="volume-effects">{m["settings.volumeEffects"]}</label>
      <input
        id="volume-effects"
        type="range"
        min="0"
        max="1"
        step="0.05"
        value={prefs.volumes.effects}
        oninput={(event) => {
          prefs.change({ effectsVolume: event.currentTarget.valueAsNumber });
        }}
        onchange={() => {
          player.play("land");
        }}
      />
      <label for="volume-ambience">{m["settings.volumeAmbience"]}</label>
      <input
        id="volume-ambience"
        type="range"
        min="0"
        max="1"
        step="0.05"
        value={prefs.volumes.ambience}
        oninput={(event) => {
          prefs.change({ ambienceVolume: event.currentTarget.valueAsNumber });
        }}
      />
    </div>
  </section>

  <section class="leaf" aria-labelledby="about">
    <h2 id="about">{m["settings.about"]}</h2>
    <p>{m["settings.aboutText"]}</p>
    <div class="links">
      <button
        class="button"
        onclick={() => {
          router.open("help");
        }}
      >
        {m["nav.help"]}
      </button>
      <Share href="/" label={m["share.game"]} />
      <a class="button" href="https://github.com/gergodrazsdik/wyrmkeep" target="_blank" rel="noreferrer">
        {m["settings.source"]}
      </a>
    </div>
  </section>
</Page>

<style>
  .languages {
    display: grid;
    grid-template-columns: 1fr 1fr;
    overflow: hidden;
    border: 1.5px solid var(--ink);
    border-radius: 4px;
  }

  .languages button {
    min-height: 2.75rem;
    border: 0;
    background: #fff5d8;
    color: var(--ink);
    font: 700 1.05rem/1.2 var(--body);
    cursor: pointer;
  }

  .languages button[aria-pressed="true"] {
    background: var(--ink);
    color: var(--page);
  }

  .languages button:focus-visible {
    outline-offset: -5px;
  }

  label {
    display: flex;
    align-items: center;
    gap: 0.6rem;
    min-height: 2.75rem;
    cursor: pointer;
  }

  .links {
    display: grid;
    gap: 0.6rem;
  }

  .volumes {
    display: grid;
    grid-template-columns: auto minmax(0, 1fr);
    column-gap: 1rem;
    align-items: center;
  }

  input[type="range"] {
    width: 100%;
    height: 2.75rem;
    margin: 0;
    accent-color: var(--wine);
  }

  input[type="checkbox"] {
    width: 1.25rem;
    height: 1.25rem;
    margin: 0;
    accent-color: var(--wine);
  }
</style>
