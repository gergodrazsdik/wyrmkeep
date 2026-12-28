<!-- SPDX-License-Identifier: GPL-3.0-or-later -->
<!-- Paused: a parchment covers the board while the clock stands still. -->
<script lang="ts">
  import type { Game } from "../../game/game.svelte";
  import { fill, type Catalogue } from "../../i18n/messages";
  import { router } from "../router.svelte";
  import { clockTime } from "../time";

  interface Props {
    game: Game;
    m: Catalogue;
    onresume: () => void;
    onreveal: () => void;
  }
  const { game, m, onresume, onreveal }: Props = $props();

  let resume = $state<HTMLButtonElement>();
  $effect(() => {
    resume?.focus({ preventScroll: true });
  });
</script>

<div class="pane" role="group" aria-labelledby="paused">
  <h2 id="paused">{m["paused.title"]}</h2>
  <p>
    {clockTime(game.time)} · {fill(m["home.progress"], {
      placed: game.play.position.dragons.length,
      total: game.play.puzzle.size,
    })}
  </p>
  <button class="button main big" bind:this={resume} onclick={onresume}>{m["paused.resume"]}</button>
  <div class="pair">
    <button
      class="button"
      onclick={() => {
        router.open("new");
      }}
    >
      {m["nav.new"]}
    </button>
    <button
      class="button"
      onclick={() => {
        router.open("settings");
      }}
    >
      {m["nav.settings"]}
    </button>
  </div>
  <button class="button" aria-describedby="reveal-note" onclick={onreveal}>{m["paused.reveal"]}</button>
  <p class="quiet" id="reveal-note">{m["paused.revealNote"]}</p>
</div>
