<!-- SPDX-License-Identifier: GPL-3.0-or-later -->
<!-- What stands on a square: a lantern with its arrow, a runestone with its count, or a portal. -->
<script lang="ts">
  import stone from "../../assets/carving/stone.webp";
  import type { Clue } from "./labels";

  interface Props {
    clue: Clue;
    /** Nothing else draws the portal. */
    still: boolean;
  }
  const { clue, still }: Props = $props();

  const angle = $derived(clue.kind === "lantern" ? clue.direction * 45 : 0);
  /** The lantern stands a little back from its arrow. */
  const back = $derived([-Math.sin((angle * Math.PI) / 180) * 5, Math.cos((angle * Math.PI) / 180) * 5]);
</script>

{#if clue.kind === "rune"}
  <img src={stone} alt="" />
  <svg viewBox="0 0 100 100" aria-hidden="true">
    <text class="count" x="50" y="79">{clue.count}</text>
  </svg>
{:else if clue.kind === "portal"}
  <svg viewBox="0 0 100 100" aria-hidden="true">
    <defs>
      <radialGradient id="portal">
        <stop offset="0" stop-color="#010006" />
        <stop offset=".36" stop-color="#0c0530" />
        <stop offset=".6" stop-color="#5a2ad0" />
        <stop offset=".78" stop-color="#d25cff" />
        <stop offset=".9" stop-color="#3a55ff" stop-opacity=".7" />
        <stop offset="1" stop-color="#1e0850" stop-opacity="0" />
      </radialGradient>
    </defs>
    {#if still}<circle cx="50" cy="50" r="47" fill="url(#portal)" />{/if}
    <text class="number" x="17" y="31">{clue.number}</text>
  </svg>
{:else}
  <svg viewBox="0 0 100 100" aria-hidden="true">
    <defs>
      <radialGradient id="lit" cx=".5" cy=".6" r=".65">
        <stop offset="0" stop-color="#fff3b0" />
        <stop offset=".5" stop-color="#ffbe3c" />
        <stop offset="1" stop-color="#c2560f" />
      </radialGradient>
      <linearGradient id="iron" x1="0" y1="0" x2="1" y2=".25">
        <stop offset="0" stop-color="#8d6a48" />
        <stop offset=".28" stop-color="#4a3226" />
        <stop offset=".7" stop-color="#221416" />
        <stop offset="1" stop-color="#5d4231" />
      </linearGradient>
    </defs>
    <g transform="translate({back[0]} {back[1]})">
      <ellipse cx="50" cy="83" rx="24" ry="3.5" fill="#12061a" opacity=".35" />
      <path
        d="M50 14.5c-5.5 0-8.500 3.500-8.500 7.500M50 14.500c5.500 0 8.500 3.500 8.500 7.500"
        fill="none"
        stroke="url(#iron)"
        stroke-width="2.2"
        stroke-linecap="round"
      />
      <path d="M36 41h28l4 33H32z" fill="url(#lit)" />
      <path d="M50 45c1 7 8 10 8 18 0 5-3 8-8 8s-8-3-8-8c0-8 7-11 8-18z" fill="#fff8d8" />
      <path
        d="M36.5 41L32.8 74M63.5 41L67.2 74M43.3 41L41.3 74M56.700 41L58.700 74"
        stroke="#2c1a17"
        stroke-width="1.3"
        fill="none"
      />
      <path
        d="M50 19.500l4.500 8.500 13 9.500v4h-35v-4l13-9.500zM30.500 74h39l2.800 7.500H27.700z"
        fill="url(#iron)"
        stroke="#1a0d12"
        stroke-width=".7"
        stroke-linejoin="round"
      />
      <path
        d="M33.500 38L46 28.700 49.600 21.500M30.500 75.200h38"
        stroke="#f0c07c"
        stroke-width=".9"
        fill="none"
        stroke-linecap="round"
        opacity=".85"
      />
      <circle cx="50" cy="19" r="2" fill="url(#iron)" />
    </g>
    <path class="arrow edge" d="M-11 -37L0 -47L11 -37" transform="translate(50 50) rotate({angle})" />
    <path class="arrow" d="M-11 -37L0 -47L11 -37" transform="translate(50 50) rotate({angle})" />
  </svg>
{/if}

<style>
  img,
  svg {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    pointer-events: none;
  }

  img {
    inset: -3% -3% -1%;
    width: 106%;
    height: 104%;
  }

  text {
    text-anchor: middle;
    font-family: var(--body);
    font-weight: 800;
    paint-order: stroke;
    stroke-linejoin: round;
  }

  .count {
    font-size: 52px;
    fill: #ffd98c;
    stroke: #2a0f04;
    stroke-width: 6;
  }

  .number {
    font-size: 30px;
    fill: #fff;
    stroke: #14063f;
    stroke-width: 6;
  }

  .arrow {
    fill: none;
    stroke: #ffe39a;
    stroke-width: 4;
    stroke-linecap: round;
    stroke-linejoin: round;
  }

  .edge {
    stroke: rgb(23 11 32 / 80%);
    stroke-width: 7;
  }
</style>
