<!-- SPDX-License-Identifier: GPL-3.0-or-later -->
<!-- The rules of this puzzle: the ones that always hold, and its twists. -->
<script lang="ts">
  import { SILHOUETTES, type Silhouette } from "../../assets/silhouettes";
  import type { Twist } from "../../engine";
  import type { Volumes } from "../../audio/player";
  import type { Play } from "../../game/play.svelte";
  import type { Catalogue } from "../../i18n/messages";

  interface Props {
    play: Play;
    m: Catalogue;
    dots: boolean;
    /** Fire, smoke and movement. */
    effects: boolean;
    volumes: Volumes;
  }
  let { play, m, dots = $bindable(), effects = $bindable(), volumes = $bindable() }: Props = $props();

  const SIGN: Partial<Record<Twist, Silhouette>> = {
    fire: "fire",
    leap: "griffin",
    portals: "portal",
    haunted: "ghost",
    fog: "fog",
  };
  const twists = $derived(play.puzzle.twists);
</script>

<section class="leaf" aria-labelledby="rules">
  <h2 id="rules">{m["play.rules"]}</h2>
  <ul>
    <li>{m[twists.includes("haunted") ? "rule.placesHaunted" : "rule.places"]}</li>
    <li>{m["rule.touch"]}</li>
    {#each twists as twist (twist)}
      {const sign = $derived(SIGN[twist])}
      <li class="twist">
        <svg class="seal" viewBox="0 0 100 100" aria-hidden="true">
          {#if sign}
            <path d={SILHOUETTES[sign]} transform="scale(.1953)" />
          {:else if twist === "runes"}
            <path d="M20 92l4-46 9-26 15-13 17 5 11 17 4 28 2 35z" />
          {:else if twist === "lanterns"}
            <path d="M50 8l7 12 18 13v7H25v-7l18-13zM31 45h38l5 35H26zM24 85h52l4 9H20z" />
          {:else}
            <path class="line" d="M16 92V46C16 24 31 9 50 9s34 15 34 37v46M34 92V50c0-11 7-19 16-19s16 8 16 19v42" />
          {/if}
        </svg>
        <span><b>{m[`twist.${twist}`]}.</b> {m[`rule.${twist}`]}</span>
      </li>
    {/each}
  </ul>
  <label><input type="checkbox" bind:checked={dots} />{m["play.dots"]}</label>
  <label><input type="checkbox" bind:checked={effects} />{m["play.effects"]}</label>
  <div class="volumes">
    {#each ["effects", "ambience"] as const as each (each)}
      <label for="volume-{each}">{m[each === "effects" ? "play.volumeEffects" : "play.volumeAmbience"]}</label>
      <input
        id="volume-{each}"
        type="range"
        min="0"
        max="1"
        step="0.05"
        value={volumes[each]}
        oninput={(event) => {
          volumes = { ...volumes, [each]: event.currentTarget.valueAsNumber };
        }}
      />
    {/each}
  </div>
</section>

<style>
  ul {
    display: grid;
    gap: 0.45rem;
    margin: 0;
    padding: 0;
    list-style: none;
  }

  .twist {
    display: grid;
    grid-template-columns: 2.6rem minmax(0, 1fr);
    gap: 0.6rem;
    align-items: start;
  }

  .seal {
    width: 2.6rem;
    height: 2.6rem;
    padding: 0.42rem;
    border-radius: 50%;
    background: radial-gradient(circle at 35% 28%, #5b2f73, #22102f 72%);
    box-shadow:
      inset 0 0 0 1.5px #d9a95166,
      0 2px 4px #0005;
    fill: #f1cd84;
  }

  .line {
    fill: none;
    stroke: #f1cd84;
    stroke-width: 8;
  }

  label {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    min-height: 2.75rem;
    cursor: pointer;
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
