<!-- SPDX-License-Identifier: GPL-3.0-or-later -->
<!-- The app: the screen for the address (router.svelte.ts), and what every screen shares. -->
<script lang="ts">
  import { untrack } from "svelte";
  import BestTimes from "./BestTimes.svelte";
  import { focusView, nameTab } from "./focus";
  import Night from "./Night.svelte";
  import Home from "./home/Home.svelte";
  import PlayScreen from "./play/PlayScreen.svelte";
  import { offline } from "./offline.svelte";
  import { prefs } from "./prefs.svelte";
  import { followLink, router } from "./router.svelte";
  import HowToPlay from "./sheets/HowToPlay.svelte";
  import NewGame from "./sheets/NewGame.svelte";
  import Settings from "./sheets/Settings.svelte";
  import { player } from "./sound";

  const route = $derived(router.route);

  $effect(() => {
    document.documentElement.lang = prefs.language;
    void nameTab(prefs.m);
  });
  // The first screen leaves the focus where the browser put it.
  $effect(() => {
    if (route.visit > 0) void focusView(untrack(() => prefs.m));
  });
  // A new version takes over where the reload can't interrupt a puzzle (ADR 0003): on the way to Home or
  // Best times, and when the game goes to the background or comes back on one of them.
  const settled = $derived(route.view !== "play" && route.sheet !== "new");
  $effect(() => {
    if (route.visit > 0 && settled)
      untrack(() => {
        offline.apply();
      });
  });
  $effect(() => {
    player.volumes = { ...prefs.volumes, master: prefs.silent ? 0 : prefs.volumes.master };
  });

  const wake = () => {
    player.wake();
  };
</script>

<svelte:window onkeydown={wake} onpointerup={wake} />
<svelte:document
  onclick={followLink}
  onvisibilitychange={() => {
    player.hidden = document.hidden;
    if (settled) offline.apply();
  }}
/>

<Night moving={prefs.effects} />
{#if route.sheet === "new"}
  <NewGame />
{:else if route.sheet === "settings"}
  <Settings />
{:else if route.sheet === "help"}
  <HowToPlay />
{:else if route.view === "play"}
  <PlayScreen {route} />
{:else if route.view === "scores"}
  <BestTimes />
{:else}
  <Home />
{/if}
