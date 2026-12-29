<!-- SPDX-License-Identifier: GPL-3.0-or-later -->
<!-- Home: the keep at night, with the menu on a parchment in its window. -->
<script lang="ts">
  import { savedGame } from "../../game/game.svelte";
  import { isLevel } from "../../game/link";
  import { finalTime, liveStreak, today } from "../../game/scoring";
  import { fill } from "../../i18n/messages";
  import Sound from "../components/Sound.svelte";
  import { docs } from "../docs";
  import { expect } from "../engine";
  import Keep from "../Keep.svelte";
  import { living } from "../living.svelte";
  import { prefs } from "../prefs.svelte";
  import { router } from "../router.svelte";
  import { clockTime } from "../time";

  const m = $derived(prefs.m);
  const saved = savedGame(docs);
  const scores = docs.scores.read();
  const streak = liveStreak(scores.streak, today());

  // The next puzzle is probably of the level played last, so it is made while the menu is up.
  const last = saved?.puzzle.level ?? scores.recent[0]?.level ?? "novice";
  if (isLevel(last)) expect(last);

  $effect(() => {
    living.loadKeep();
  });
</script>

<main>
  <div class="hold">
    <Keep {m} title={m["app.name"]} size={0} effects={living.keep} moving={prefs.effects} move={undefined}>
      <div class="pane">
        {#if !saved}<p class="tagline">{m["home.tagline"]}</p>{/if}
        {#if saved}
          <a class="button main big" href="/play">
            {m["home.continue"]}
            <small>
              {m[`level.${saved.puzzle.level}`]} · {clockTime(finalTime(saved.elapsed, saved.hints))} · {fill(
                m["home.progress"],
                { placed: saved.position.dragons.length, total: saved.puzzle.size },
              )}
            </small>
          </a>
        {/if}
        <button
          class={["button", "big", { main: !saved }]}
          onclick={() => {
            router.open("new");
          }}
        >
          {m["nav.new"]}
        </button>
        <div class="pair">
          <a class="button" href="/scores">{m["nav.scores"]}</a>
          <button
            class="button"
            onclick={() => {
              router.open("help");
            }}
          >
            {m["nav.help"]}
          </button>
        </div>
        <div class="last">
          <button
            class="button"
            onclick={() => {
              router.open("settings");
            }}
          >
            {m["nav.settings"]}
          </button>
          <Sound />
        </div>
      </div>
    </Keep>
  </div>
  {#if streak > 1}<p class="streak">{fill(m["home.streak"], { days: streak })}</p>{/if}
</main>

<style>
  main {
    padding: max(1rem, env(safe-area-inset-top)) 1rem 2.5rem;
    overflow-x: clip;
    text-align: center;
  }

  .hold {
    max-width: max(20rem, min(39rem, calc((100vh - 3.5rem) * 0.73)));
    margin: 0 auto;
  }

  .last {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    gap: 0.6rem;
  }

  .tagline {
    font-size: 1.1rem;
  }

  .streak {
    margin: 0.75rem 0 0;
    font: 700 1.4rem/1.2 var(--title);
  }

  @media (max-width: 480px) {
    /* The frame reaches almost to the screen's edge. */
    .hold {
      margin: 0 -0.625rem;
    }
  }
</style>
