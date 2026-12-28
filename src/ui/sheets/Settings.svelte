<!-- SPDX-License-Identifier: GPL-3.0-or-later -->
<!-- Settings. Each one is saved as it changes. -->
<script lang="ts">
  import { version } from "../../../package.json";
  import { fill, languages } from "../../i18n/messages";
  import Page from "../components/Page.svelte";
  import Share from "../components/Share.svelte";
  import { offline } from "../offline.svelte";
  import { prefs } from "../prefs.svelte";
  import { router } from "../router.svelte";
  import { player } from "../sound";

  const m = $derived(prefs.m);
  /** After the version, once the game is stored: whether a newer one waits. */
  const status = $derived(
    offline.state === "ready" ? ` · ${m[offline.update ? "offline.updateWaiting" : "offline.upToDate"]}` : "",
  );

  const VOLUMES = [
    ["effects", "effectsVolume"],
    ["music", "musicVolume"],
    ["ambience", "ambienceVolume"],
    ["fire", "fireVolume"],
  ] as const;
  const TITLES = {
    effects: "settings.volumeEffects",
    music: "settings.volumeMusic",
    ambience: "settings.volumeAmbience",
    fire: "settings.volumeFire",
  } as const;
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
      {#each VOLUMES as [name, field] (name)}
        <label for="volume-{name}">{m[TITLES[name]]}</label>
        <input
          id="volume-{name}"
          type="range"
          min="0"
          max="1"
          step="0.05"
          value={prefs.volumes[name]}
          aria-valuetext="{Math.round(prefs.volumes[name] * 100)}%"
          oninput={(event) => {
            prefs.change({ [field]: event.currentTarget.valueAsNumber });
          }}
          onchange={() => {
            if (name === "effects") player.play("land");
          }}
        />
      {/each}
    </div>
    <p class="quiet">{m["settings.music"]}</p>
  </section>

  <section class="leaf" aria-labelledby="about">
    <h2 id="about">{m["settings.about"]}</h2>
    <p>{m["settings.aboutText"]}</p>
    <div class="version" aria-live="polite">
      <p>
        <strong>{m[`offline.${offline.state}`]}</strong><br />
        {fill(m["offline.version"], { version })}{status}
      </p>
      {#if offline.update}
        <button
          class="button main"
          onclick={() => {
            offline.apply();
          }}
        >
          {m["offline.updateNow"]}
        </button>
      {/if}
    </div>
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

  .version {
    display: grid;
    gap: 0.6rem;
    margin: 0.75rem 0 1rem;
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
