<!-- SPDX-License-Identifier: GPL-3.0-or-later -->
<!-- The night behind every page: stars, the moon, a far keep, woods, and fog between them (art/night.ts). -->
<!-- It stays where it is while the page scrolls. -->
<script lang="ts">
  import castle from "../assets/night/castle.webp";

  const { moving }: { moving: boolean } = $props();
</script>

<div class={["night", { moving }]} aria-hidden="true">
  <div class="stars"></div>
  <div class="stars bright"></div>
  <div class="moon"></div>
  <div class="hills"></div>
  <div class="fog far"></div>
  <div class="pines far"></div>
  <img class="castle" src={castle} alt="" />
  <div class="fog"></div>
  <div class="pines"></div>
  <div class="fog near"></div>
</div>

<style>
  .night {
    /* The land's height: about a third of the screen. */
    --land: clamp(11rem, 36vh, 24rem);

    position: fixed;
    inset: 0 0 auto;
    z-index: -1;
    height: 100lvh;
    overflow: hidden;
    background: linear-gradient(#0d0a2e, #1f1144 34%, #43215c 62%, #7a3873 82%, #a8506f);
    pointer-events: none;
  }

  .night > * {
    position: absolute;
  }

  .stars {
    inset: 0 0 25%;
    background: url("../assets/night/stars.svg");
    mask-image: linear-gradient(#000 55%, #0000);
  }

  .bright {
    background-image: url("../assets/night/bright-stars.svg");
  }

  /* The disc is a quarter of its halo. */
  .moon {
    --halo: clamp(24rem, 54vw, 44rem);

    top: calc(7vh + 5rem - var(--halo) / 2);
    right: calc(7vw + 5rem - var(--halo) / 2);
    width: var(--halo);
    height: var(--halo);
    background:
      url("../assets/night/moon.webp") 50% / 25% no-repeat,
      radial-gradient(closest-side, #ffe2ba66 12%, #ffc8aa2e 32%, #ffaaaa12 62%, #ffaaaa00);
  }

  .hills {
    right: 0;
    bottom: calc(var(--land) * 0.42);
    left: 0;
    height: calc(var(--land) * 0.55);
    background: url("../assets/night/hills.svg") 50% 100% / auto 100% repeat-x;
    box-shadow: 0 calc(var(--land) * 0.2) #3a1f57;
  }

  .castle {
    bottom: calc(var(--land) * 0.2);
    left: max(-3rem, 3vw);
    width: auto;
    height: calc(var(--land) * 1.05);
  }

  .pines {
    right: 0;
    bottom: 0;
    left: 0;
    height: calc(var(--land) * 0.5);
    background: url("../assets/night/pines.svg") 0 100% / auto 100% repeat-x;
  }

  .pines.far {
    bottom: calc(var(--land) * 0.3);
    height: calc(var(--land) * 0.32);
    background-image: url("../assets/night/far-pines.svg");
    box-shadow: 0 calc(var(--land) * 0.3 - 1px) #25123a;
  }

  .fog {
    --tile: calc(var(--land) * 3.4);

    bottom: calc(var(--land) * 0.12);
    left: 0;
    width: calc(100% + var(--tile));
    height: calc(var(--land) * 0.62);
    background: url("../assets/night/fog.webp") 0 0 / var(--tile) 100% repeat-x;
    opacity: 0.5;
  }

  .fog.far {
    --tile: calc(var(--land) * 4.6);

    bottom: calc(var(--land) * 0.42);
    height: calc(var(--land) * 0.8);
    opacity: 0.42;
  }

  .fog.near {
    --tile: calc(var(--land) * 5.2);

    bottom: calc(var(--land) * -0.16);
    height: calc(var(--land) * 0.5);
    opacity: 0.34;
  }

  .moving .fog {
    animation: drift 110s linear infinite;
  }

  .moving .fog.far {
    animation-duration: 210s;
    animation-direction: reverse;
  }

  .moving .fog.near {
    animation-duration: 75s;
  }

  .moving .bright {
    animation: twinkle 7s ease-in-out infinite alternate;
  }

  @keyframes drift {
    to {
      transform: translateX(calc(var(--tile) * -1));
    }
  }

  @keyframes twinkle {
    from {
      opacity: 0.35;
    }
  }
</style>
