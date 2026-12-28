<!-- SPDX-License-Identifier: GPL-3.0-or-later -->
<!-- The page until the game is there (milestone 3 replaces it): a castle at night and one line of news. -->
<script lang="ts">
  import castle from "../assets/castle.svg";
  import type { Catalogue } from "../i18n/messages";

  const { m }: { m: Catalogue } = $props();
</script>

<main>
  <div class="moon"></div>
  <h1>{m["app.name"]}</h1>
  <p class="tagline">{m["placeholder.tagline"]}</p>
  <img src={castle} alt="" width="400" height="200" />
  <p class="status">{m["placeholder.status"]}</p>
</main>

<style>
  main {
    position: relative;
    min-height: 100dvh;
    display: grid;
    align-content: center;
    justify-items: center;
    padding: 1.5rem;
    overflow: hidden;
    text-align: center;
  }

  .moon {
    width: 5rem;
    aspect-ratio: 1;
    border-radius: 50%;
    background: var(--glow);
    box-shadow:
      0 0 1.5rem var(--glow),
      0 0 6rem var(--stone-lit);
  }

  h1 {
    margin: 1.5rem 0 0;
    font: 700 clamp(3.5rem, 14vw, 6rem) / 1 var(--title);
  }

  p {
    margin: 0;
  }

  .tagline {
    margin-top: 0.5rem;
    font-size: 1.25rem;
  }

  img {
    display: block;
    width: min(100%, 34rem);
    height: auto;
    margin-top: 1rem;
  }

  .status {
    position: relative;
    width: min(100%, 34rem);
    padding: 1rem 1.25rem;
    border-radius: 3px;
    background: linear-gradient(var(--page), var(--page-2));
    color: var(--ink);
    font-size: 1.125rem;
    font-weight: 700;
  }

  @media (max-height: 480px) {
    .moon {
      position: absolute;
      top: 1.5rem;
      right: 3rem;
    }

    h1 {
      margin-top: 0;
    }

    img {
      width: 18rem;
      margin-top: 0;
    }
  }
</style>
