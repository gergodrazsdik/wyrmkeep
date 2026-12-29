<!-- SPDX-License-Identifier: GPL-3.0-or-later -->
<!-- The volumes: the master and each kind of sound. In Settings, and behind the sound button. -->
<script lang="ts">
  import { prefs } from "../prefs.svelte";
  import { player } from "../sound";

  const m = $derived(prefs.m);
  const VOLUMES = [
    ["master", "masterVolume", "settings.volumeMaster"],
    ["effects", "effectsVolume", "settings.volumeEffects"],
    ["music", "musicVolume", "settings.volumeMusic"],
    ["ambience", "ambienceVolume", "settings.volumeAmbience"],
    ["fire", "fireVolume", "settings.volumeFire"],
  ] as const;
  // Settings and the sound button can show them at the same time.
  const id = $props.id();
</script>

<div>
  {#each VOLUMES as [name, field, title] (name)}
    <label for="{id}-{name}">{m[title]}</label>
    <input
      id="{id}-{name}"
      type="range"
      min="0"
      max="1"
      step="0.05"
      value={prefs.volumes[name]}
      aria-valuetext="{Math.round(prefs.volumes[name] * 100)}%"
      oninput={(event) => {
        const volume = event.currentTarget.valueAsNumber;
        // Whoever moves the master wants to hear it.
        prefs.change(name === "master" ? { masterVolume: volume, muted: false } : { [field]: volume });
      }}
      onchange={() => {
        if (name === "effects" || name === "master") player.play("land");
      }}
    />
  {/each}
</div>

<style>
  div {
    display: grid;
    grid-template-columns: auto minmax(0, 1fr);
    column-gap: 1rem;
    align-items: center;
  }

  input {
    width: 100%;
    height: 2.75rem;
    margin: 0;
    accent-color: var(--wine);
  }
</style>
