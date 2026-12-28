<!-- SPDX-License-Identifier: GPL-3.0-or-later -->
<!-- The app: the screen for the address (router.svelte.ts), and what every screen shares. -->
<script lang="ts">
  import { untrack } from "svelte";
  import BestTimes from "./BestTimes.svelte";
  import { focusView, nameTab } from "./focus";
  import Home from "./home/Home.svelte";
  import PlayScreen from "./play/PlayScreen.svelte";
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
  $effect(() => {
    player.volumes = prefs.volumes;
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
  }}
/>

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
