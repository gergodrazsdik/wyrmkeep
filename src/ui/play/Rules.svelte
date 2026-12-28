<!-- SPDX-License-Identifier: GPL-3.0-or-later -->
<!-- The rules of this puzzle: the ones that always hold, and its twists. -->
<script lang="ts">
  import type { Play } from "../../game/play.svelte";
  import type { Catalogue } from "../../i18n/messages";
  import TwistRule from "../TwistRule.svelte";

  interface Props {
    play: Play;
    m: Catalogue;
  }
  const { play, m }: Props = $props();

  const twists = $derived(play.puzzle.twists);
</script>

<section class="leaf" aria-labelledby="rules">
  <h2 id="rules">{m["play.rules"]}</h2>
  <ul>
    <li>{m[twists.includes("haunted") ? "rule.placesHaunted" : "rule.places"]}</li>
    <li>{m["rule.touch"]}</li>
    {#each twists as twist (twist)}
      <li><TwistRule {twist} {m} /></li>
    {/each}
  </ul>
</section>

<style>
  ul {
    display: grid;
    gap: 0.45rem;
    margin: 0;
    padding: 0;
    list-style: none;
  }
</style>
