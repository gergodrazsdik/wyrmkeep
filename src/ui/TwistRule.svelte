<!-- SPDX-License-Identifier: GPL-3.0-or-later -->
<!-- A twist's rule, with its seal. -->
<script lang="ts">
  import { SILHOUETTES, type Silhouette } from "../assets/silhouettes";
  import type { Twist } from "../engine";
  import type { Catalogue } from "../i18n/messages";

  const { twist, m }: { twist: Twist; m: Catalogue } = $props();

  const SIGN: Partial<Record<Twist, Silhouette>> = {
    fire: "fire",
    leap: "griffin",
    portals: "portal",
    haunted: "ghost",
    fog: "fog",
  };
  const sign = $derived(SIGN[twist]);
</script>

<div>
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
</div>

<style>
  div {
    display: grid;
    grid-template-columns: 2.6rem minmax(0, 1fr);
    gap: 0.6rem;
    align-items: start;
  }

  .seal {
    width: 2.6rem;
    height: 2.6rem;
    padding: 0.42rem;
    fill: currentcolor;
  }

  .line {
    fill: none;
    stroke: currentcolor;
    stroke-width: 8;
  }
</style>
