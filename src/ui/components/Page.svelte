<!-- SPDX-License-Identifier: GPL-3.0-or-later -->
<!-- A page of the book: a title with the way back, and sheets of parchment under it. -->
<script lang="ts">
  import type { Snippet } from "svelte";
  import { prefs } from "../prefs.svelte";
  import { router } from "../router.svelte";
  import Icon from "./Icon.svelte";
  import Sound from "./Sound.svelte";

  const { title, children }: { title: string; children: Snippet } = $props();
</script>

<main>
  <header>
    <button
      class="round"
      aria-label={prefs.m["nav.back"]}
      onclick={() => {
        router.back();
      }}
    >
      <Icon name="back" />
    </button>
    <h1>{title}</h1>
    <Sound />
  </header>
  {@render children()}
</main>

<style>
  main {
    display: grid;
    gap: 1.1rem;
    max-width: 40rem;
    margin: 0 auto;
    /* Clear of a phone's camera. */
    padding: max(1.6rem, calc(env(safe-area-inset-top) + 0.4rem)) 1rem 2.5rem;
  }

  header {
    display: flex;
    align-items: center;
    gap: 0.75rem;
  }

  h1 {
    flex: 1;
    margin: 0;
    /* The longest title, Játékszabály, still fits at 320 px. */
    font: 700 min(2.4rem, 10.5vw) / 1 var(--title);
    text-shadow: 0 2px 6px #0d0a2e;
  }

  h1:focus {
    outline: none;
  }
</style>
