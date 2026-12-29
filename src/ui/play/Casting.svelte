<!-- SPDX-License-Identifier: GPL-3.0-or-later -->
<!-- The window while the first puzzle is made: dark glass, and a light that wanders behind it. -->
<!-- The coach says in words what is going on. -->
<script lang="ts">
  import { SILHOUETTES } from "../../assets/silhouettes";
  import { COLOURS } from "../../game/colours";
  import { GLASS } from "./colours";

  /** Whether the light moves. */
  const { moving }: { moving: boolean } = $props();

  /** Panes on a side, as many as the frame's letters. */
  const SIDE = 7;
  const panes = Array.from({ length: SIDE * SIDE }, (_, i) => {
    const [row, column] = [Math.floor(i / SIDE), i % SIDE];
    // Neighbours differ, and the light goes across from corner to corner.
    const colour = COLOURS[(column * 3 + row * 7 + ((row * column) % 4)) % COLOURS.length] ?? "amethyst";
    return { glass: GLASS[colour], delay: (row + column) * 0.09 + ((i * 7) % 5) * 0.05 };
  });
</script>

<div class={["window", { moving }]} aria-hidden="true">
  {#each panes as { glass, delay }, i (i)}
    <i style:--glass={glass} style:animation-delay="{delay}s"></i>
  {/each}
  <svg viewBox="0 0 512 512"><path d={SILHOUETTES.dragon} /></svg>
</div>

<style>
  .window {
    position: relative;
    display: grid;
    grid-template-columns: repeat(7, 1fr);
    gap: 3px;
    aspect-ratio: 1;
    padding: 3px;
    background: var(--lead);
  }

  i {
    background: linear-gradient(135deg, #fff3, #0000 45%, #0004), var(--glass);
    opacity: 0.3;
  }

  svg {
    position: absolute;
    inset: 24%;
    fill: var(--glow);
    filter: drop-shadow(0 0 12px #ffb84dcc) drop-shadow(0 2px 3px #12041c);
  }

  .moving i {
    animation: light 1.9s ease-in-out infinite both;
  }

  .moving svg {
    animation: breathe 1.9s ease-in-out infinite alternate;
  }

  @keyframes light {
    0%,
    70%,
    100% {
      opacity: 0.16;
    }

    30% {
      opacity: 0.85;
    }
  }

  @keyframes breathe {
    from {
      opacity: 0.85;
      transform: scale(0.96);
    }
  }
</style>
