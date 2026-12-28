<!-- SPDX-License-Identifier: GPL-3.0-or-later -->
<!-- A new puzzle: the player picks the level, and the castle draws the twists. -->
<script lang="ts">
  import { LEVELS, type Level } from "../../engine";
  import type { Catalogue } from "../../i18n/messages";

  interface Props {
    m: Catalogue;
    level: Level;
    cast: () => void;
  }
  let { m, level = $bindable(), cast }: Props = $props();
</script>

<section class="leaf" aria-labelledby="new">
  <h2 id="new">{m["play.new"]}</h2>
  <div class="levels" role="group" aria-label={m["play.level"]}>
    {#each LEVELS as each (each)}
      <button
        type="button"
        aria-pressed={level === each}
        onclick={() => {
          level = each;
        }}
      >
        {m[`level.${each}`]}
      </button>
    {/each}
  </div>
  <p class="quiet">{m[`levelNote.${level}`]}</p>
  <button class="button main cast" onclick={cast}>{m["play.cast"]}</button>
</section>

<style>
  .levels {
    display: grid;
    grid-template-columns: repeat(5, auto);
    overflow: hidden;
    border: 1.5px solid var(--ink);
    border-radius: 4px;
  }

  .levels button {
    min-height: 2.75rem;
    padding: 0 0.1rem;
    border: 0;
    border-right: 1px solid var(--line);
    background: #fff5d8;
    color: var(--ink);
    font: 700 clamp(0.82rem, 3.5vw, 1rem) / 1.2 var(--body);
    cursor: pointer;
  }

  .levels button:last-child {
    border: 0;
  }

  .levels button[aria-pressed="true"] {
    background: var(--ink);
    color: var(--page);
  }

  .levels button:focus-visible {
    outline-offset: -4px;
  }

  .cast {
    min-height: 3.25rem;
    font: 700 1.45rem/1 var(--title);
  }
</style>
