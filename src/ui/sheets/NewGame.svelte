<!-- SPDX-License-Identifier: GPL-3.0-or-later -->
<!-- New game: a press on a level starts a puzzle of it. The castle draws the twists. -->
<script lang="ts">
  import { LEVEL_RULE, LEVELS } from "../../engine";
  import { levelLink } from "../../game/link";
  import { fill } from "../../i18n/messages";
  import Page from "../components/Page.svelte";
  import { docs } from "../docs";
  import { prefs } from "../prefs.svelte";
  import { router } from "../router.svelte";
  import { clockTime } from "../time";

  const m = $derived(prefs.m);
  const { levels } = docs.scores.read();
  const saved = docs.game.read() !== null;
</script>

<Page title={m["nav.new"]}>
  <p>{m["new.intro"]}</p>
  <ul>
    {#each LEVELS as level, i (level)}
      {const best = $derived(levels[level]?.best)}
      {const { size } = $derived(LEVEL_RULE[level])}
      <li>
        <button
          class="leaf level"
          onclick={() => {
            router.go(levelLink(level), { replace: true });
          }}
        >
          <span class="seal" aria-hidden="true">{["I", "II", "III", "IV", "V"][i]}</span>
          <span class="name">{m[`level.${level}`]}</span>
          <span class="size">{size}×{size}</span>
          <span class="note">
            {m[`levelNote.${level}`]}
            {#if best}<b>{fill(m["new.best"], { time: clockTime(best.time) })}</b>{/if}
          </span>
        </button>
      </li>
    {/each}
  </ul>
  {#if saved}<p>{m["new.replaces"]}</p>{/if}
</Page>

<style>
  p {
    margin: 0;
  }

  ul {
    display: grid;
    gap: 0.7rem;
    margin: 0;
    padding: 0;
    list-style: none;
  }

  .level {
    grid-template-columns: 3rem minmax(0, 1fr) auto;
    gap: 0 0.9rem;
    align-items: baseline;
    width: 100%;
    padding: 0.75rem 1rem;
    border: 0;
    font: inherit;
    text-align: left;
    cursor: pointer;
    touch-action: manipulation;
  }

  .level:hover {
    filter: brightness(1.05);
  }

  .level:focus-visible {
    outline-color: var(--glow);
    outline-offset: 3px;
  }

  .seal {
    grid-row: span 2;
    align-self: center;
    width: 3rem;
    height: 3rem;
    font: 700 1.5rem/3rem var(--title);
    text-align: center;
  }

  .name {
    font: 700 1.6rem/1.15 var(--title);
  }

  .size {
    color: var(--ink-2);
    font-weight: 700;
  }

  .note {
    grid-column: 2 / -1;
    color: var(--ink-2);
    line-height: 1.35;
  }

  b {
    color: var(--ink);
    white-space: nowrap;
  }
</style>
