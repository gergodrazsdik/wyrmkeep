<!-- SPDX-License-Identifier: GPL-3.0-or-later -->
<!-- How to play: the rules with a picture, how to work the board, and every twist. -->
<script lang="ts">
  import { SILHOUETTES } from "../../assets/silhouettes";
  import { TWISTS } from "../../engine";
  import Page from "../components/Page.svelte";
  import { prefs } from "../prefs.svelte";
  import { router } from "../router.svelte";
  import TwistRule from "../TwistRule.svelte";

  const m = $derived(prefs.m);

  // A corner of a board: one dragon, and the squares it guards.
  const SIZE = 5;
  const DRAGON = { row: 1, column: 3 };
  const squares = Array.from({ length: SIZE * SIZE }, (_, cell) => {
    const row = Math.floor(cell / SIZE);
    const column = cell % SIZE;
    const [down, across] = [Math.abs(row - DRAGON.row), Math.abs(column - DRAGON.column)];
    const dragon = down === 0 && across === 0;
    return { row, column, dragon, guarded: !dragon && (down === 0 || across === 0 || (down === 1 && across === 1)) };
  });
</script>

<Page title={m["nav.help"]}>
  <section class="leaf" aria-labelledby="goal">
    <h2 id="goal">{m["help.goal"]}</h2>
    <div class="goal">
      <div>
        <p>{m["rule.places"]}</p>
        <p>{m["rule.touch"]}</p>
        <p class="quiet">{m["help.guards"]}</p>
      </div>
      <svg viewBox="-1 -1 252 252" aria-hidden="true">
        {#each squares as { row, column, dragon, guarded } (`${row} ${column}`)}
          <rect class={{ other: row + column < 4 }} x={column * 50} y={row * 50} width="50" height="50" />
          {#if guarded}<circle cx={column * 50 + 25} cy={row * 50 + 25} r="6" />{/if}
          {#if dragon}
            <path d={SILHOUETTES.dragon} transform="translate({column * 50 + 4} {row * 50 + 4}) scale(.082)" />
          {/if}
        {/each}
      </svg>
    </div>
  </section>

  <section class="leaf" aria-labelledby="guess">
    <h2 id="guess">{m["help.guess"]}</h2>
    <p>{m["help.guessText"]}</p>
  </section>

  <section class="leaf" aria-labelledby="playing">
    <h2 id="playing">{m["help.play"]}</h2>
    <p>{m["play.how"]}</p>
    <p>{m["help.undo"]}</p>
    <p>{m["help.hint"]}</p>
    <p class="quiet">{m["help.keys"]}</p>
  </section>

  <section class="leaf" aria-labelledby="twists">
    <h2 id="twists">{m["help.twists"]}</h2>
    <p>{m["help.twistsText"]}</p>
    <ul>
      {#each TWISTS as twist (twist)}<li><TwistRule {twist} {m} /></li>{/each}
    </ul>
  </section>

  <button
    class="button main big"
    onclick={() => {
      router.open("new");
    }}
  >
    {m["nav.new"]}
  </button>
</Page>

<style>
  .goal {
    display: grid;
    grid-template-columns: minmax(0, 1fr) minmax(7rem, 11rem);
    gap: 1rem;
    align-items: center;
  }

  .goal div {
    display: grid;
    gap: 0.5rem;
  }

  /* On a phone the picture goes under the text, so neither is squeezed. */
  @media (width <= 30rem) {
    .goal {
      grid-template-columns: minmax(0, 1fr);
    }

    .goal svg {
      width: min(100%, 14rem);
      justify-self: center;
    }
  }

  rect {
    fill: #7a4fb0;
    stroke: var(--lead);
    stroke-width: 1.5;
  }

  .other {
    fill: #d9a441;
  }

  circle {
    fill: #1a0f24b0;
  }

  path {
    fill: var(--lead);
  }

  ul {
    display: grid;
    gap: 0.7rem;
    margin: 0;
    padding: 0;
    list-style: none;
  }
</style>
