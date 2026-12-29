<!-- SPDX-License-Identifier: GPL-3.0-or-later -->
<!-- A twist's rule, with its seal. -->
<script lang="ts">
  import type { Twist } from "../engine";
  import type { Catalogue } from "../i18n/messages";
  import { EMBLEMS } from "./emblems";

  const { twist, m }: { twist: Twist; m: Catalogue } = $props();
  const emblem = $derived(EMBLEMS[twist]);
</script>

<div>
  <svg class="seal" viewBox="0 0 100 100" aria-hidden="true">
    <path class={{ line: emblem.line }} d={emblem.path} transform="scale({emblem.scale})" />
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
