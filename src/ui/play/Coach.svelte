<!-- SPDX-License-Identifier: GPL-3.0-or-later -->
<!-- What the game has to say right now: a hint, what Check found, how to play, or the end. -->
<script lang="ts">
  import type { Play } from "../../game/play.svelte";
  import { describeStep } from "../../i18n/hints";
  import { fill, type Catalogue, type Language } from "../../i18n/messages";
  import type { Casting } from "./casting";

  interface Props {
    play: Play | undefined;
    casting: Casting | undefined;
    /** The time with the hints' minutes, as text. */
    time: string;
    m: Catalogue;
    language: Language;
    /** Starts the next puzzle. */
    next: () => void;
  }
  const { play, casting, time, m, language, next }: Props = $props();

  const solvedText = $derived.by(() => {
    const count = play?.hints ?? 0;
    const key = count === 0 ? "play.solvedTime" : count === 1 ? "play.solvedHintOne" : "play.solvedHints";
    return fill(m[key], { time, count });
  });
</script>

<div class="coach" aria-live="polite">
  {#if casting?.failed}
    <p><b>{m["play.failed"]}</b></p>
    <button class="button main" onclick={next}>{m["play.again"]}</button>
  {:else if casting || !play}
    <p><b>{m["play.casting"]}</b></p>
    {#if casting && casting.attempt > 1}
      <!-- Only for the eyes: it changes too often to be read out. -->
      <p class="quiet" aria-hidden="true">{fill(m["play.castingNote"], { count: casting.attempt - 1 })}</p>
    {/if}
  {:else if play.revealed}
    <p><b>{m["play.revealed"]}</b></p>
    <button class="button main" onclick={next}>{m["play.next"]}</button>
  {:else if play.solved}
    <p><b>{m["play.solved"]}</b> {solvedText}</p>
    <button class="button main" onclick={next}>{m["play.next"]}</button>
  {:else if play.hint}
    {const { step, haunted } = $derived(play.hint)}
    <p>
      <b>{m[`technique.${step.technique}`]}.</b>
      {describeStep({ step, size: play.puzzle.size, colours: play.colours, haunted }, language)}
    </p>
    <button
      class="button"
      onclick={() => {
        play.takeHint();
      }}
    >
      {m[step.place.length > 0 ? "play.placeDragon" : "play.markSquares"]}
    </button>
  {:else if play.checked}
    {const count = $derived(play.checked.wrong.length)}
    <p>
      <b>{count === 0 ? m["play.right"] : fill(m[count === 1 ? "play.wrongOne" : "play.wrongSome"], { count })}</b>
    </p>
    {#if play.checked.forHint}<p class="quiet">{m["play.fixFirst"]}</p>{/if}
  {:else if play.full}
    <p><b>{m["play.full"]}</b></p>
  {:else}
    <p>{m["play.how"]}</p>
    <p class="quiet">{m["play.keys"]}</p>
  {/if}
</div>

<style>
  .coach {
    display: grid;
    align-content: start;
    gap: 0.5rem;
    min-height: 5.6rem;
    padding-top: 0.75rem;
    border-top: 1.5px solid var(--line);
  }

  .button {
    justify-self: start;
    padding-inline: 1rem;
  }
</style>
