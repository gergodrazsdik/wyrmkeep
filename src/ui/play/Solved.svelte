<!-- SPDX-License-Identifier: GPL-3.0-or-later -->
<!-- The end: how long it took, how that compares, and where to go from here. The board stays in view. -->
<script lang="ts">
  import { HINT_PENALTY } from "../../game/play.svelte";
  import type { Recorded } from "../../game/scoring";
  import { fill, type Catalogue } from "../../i18n/messages";
  import Share from "../components/Share.svelte";
  import { router } from "../router.svelte";
  import { clockTime } from "../time";

  interface Props {
    recorded: Recorded;
    m: Catalogue;
    /** The puzzle's address. */
    link: string;
    /** Starts the next puzzle. */
    next: () => void;
  }
  const { recorded, m, link, next }: Props = $props();
  const { result, previousBest } = $derived(recorded);
  const penalty = $derived(result.hints * HINT_PENALTY);

  let heading = $state<HTMLElement>();
  $effect(() => {
    heading?.focus({ preventScroll: true });
  });

  // The game is over, so the way back doesn't lead to its board.
  const leave = (href: string, sheet?: "new") => {
    router.go(href, { replace: true, ...(sheet && { sheet }) });
  };
</script>

<h2 tabindex="-1" bind:this={heading}>{m["play.solved"]}</h2>
{#if result.best && previousBest}<p class="record">{m["solved.record"]}</p>{/if}
<!-- Above the times, so that it shows on a phone without scrolling. -->
<button class="button main big" onclick={next}>{m["play.next"]}</button>
<dl>
  {#if result.hints > 0}
    <div>
      <dt>{m["solved.played"]}</dt>
      <dd>{clockTime(result.time - penalty)}</dd>
    </div>
    <div>
      <dt>{fill(m["solved.hints"], { count: result.hints })}</dt>
      <dd>+{clockTime(penalty)}</dd>
    </div>
  {/if}
  <div class="total">
    <dt>{m[result.hints > 0 ? "solved.time" : "solved.timeClean"]}</dt>
    <dd>{clockTime(result.time)}</dd>
  </div>
  {#if previousBest}
    <div>
      <dt>{m[result.best ? "solved.previousBest" : "solved.best"]}</dt>
      <dd>{clockTime(previousBest.time)}</dd>
    </div>
  {/if}
</dl>
<div class="pair">
  <button
    class="button"
    onclick={() => {
      leave("/", "new");
    }}
  >
    {m["solved.level"]}
  </button>
  <button
    class="button"
    onclick={() => {
      leave("/scores");
    }}
  >
    {m["nav.scores"]}
  </button>
</div>
<Share href={link} label={m["share.puzzle"]} />

<style>
  h2:focus {
    outline: none;
  }

  .record {
    justify-self: start;
    padding: 0.1rem 0.7rem;
    border-radius: 1rem;
    background: var(--wine);
    color: #fff6df;
    font-weight: 700;
  }

  dl {
    display: grid;
    gap: 0.15rem;
    margin: 0;
  }

  dl div {
    display: flex;
    justify-content: space-between;
    gap: 1rem;
  }

  dd {
    margin: 0;
    font-weight: 700;
    font-variant-numeric: tabular-nums;
  }

  .total {
    padding-block: 0.3rem;
    border-block: 1.5px solid var(--line);
    font-size: 1.3rem;
    font-weight: 700;
  }

  .total dd {
    font-weight: 800;
  }

  .pair {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 0.6rem;
  }
</style>
