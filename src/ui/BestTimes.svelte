<!-- SPDX-License-Identifier: GPL-3.0-or-later -->
<!-- Best times: the record of every level, the last games, and a way to forget them all. -->
<script lang="ts">
  import { LEVELS } from "../engine";
  import { isLevel, levelLink } from "../game/link";
  import { dayBefore, liveStreak, today } from "../game/scoring";
  import { fill } from "../i18n/messages";
  import Page from "./components/Page.svelte";
  import { docs } from "./docs";
  import { prefs } from "./prefs.svelte";
  import { clockTime } from "./time";

  /** Of the last games, this many are listed. */
  const SHOWN = 10;

  const m = $derived(prefs.m);
  let scores = $state.raw(docs.scores.read());
  const records = $derived(Object.values(scores.levels));
  const solved = $derived(records.reduce((sum, level) => sum + level.solved, 0));
  const clean = $derived(records.reduce((sum, level) => sum + level.clean, 0));
  const now = today();
  const streak = $derived(liveStreak(scores.streak, now));

  function dayName(day: string): string {
    if (day === now) return m["scores.today"];
    if (day === dayBefore(now)) return m["scores.yesterday"];
    return new Intl.DateTimeFormat(prefs.language, { month: "short", day: "numeric", timeZone: "UTC" }).format(
      new Date(`${day}T00:00:00Z`),
    );
  }
  const help = (hints: number) =>
    hints === 0 ? m["scores.noHints"] : fill(m[hints === 1 ? "scores.hint" : "scores.hints"], { count: hints });

  let dialog = $state<HTMLDialogElement>();
  function reset() {
    docs.scores.remove();
    scores = docs.scores.read();
    dialog?.close();
    document.querySelector("h1")?.focus();
  }
</script>

<Page title={m["nav.scores"]}>
  <section class="leaf totals" aria-label={m["scores.totals"]}>
    <p><b>{solved}</b> {m["scores.solved"]}</p>
    <p><b>{clean}</b> {m["scores.clean"]}</p>
    <p><b>{streak}</b> {m["scores.streak"]}</p>
  </section>

  <ul class="leaf">
    {#each LEVELS as level, i (level)}
      {const record = $derived(scores.levels[level])}
      <li class="level">
        <span class="seal" aria-hidden="true">{["I", "II", "III", "IV", "V"][i]}</span>
        <span>
          <b class="name">{m[`level.${level}`]}</b>
          <span class="quiet">
            {record
              ? fill(m["scores.level"], {
                  solved: record.solved,
                  average: clockTime(record.totalTime / record.solved),
                })
              : m["scores.never"]}
          </span>
        </span>
        {#if record?.best}
          <span class="best">
            <b class="time">{clockTime(record.best.time)}</b>
            <span class="quiet">{help(record.best.hints)}</span>
          </span>
        {:else}
          <a class="button" href={levelLink(level)} aria-label="{m['scores.try']}: {m[`level.${level}`]}">
            {m["scores.try"]}
          </a>
        {/if}
      </li>
    {/each}
  </ul>

  <section class="leaf" aria-labelledby="recent">
    <h2 id="recent">{m["scores.recent"]}</h2>
    {#if scores.recent.length > 0}
      <ul>
        {#each scores.recent.slice(0, SHOWN) as game, i (i)}
          <li class="game">
            <b>{isLevel(game.level) ? m[`level.${game.level}`] : game.level}</b>
            <span class="quiet">{dayName(game.day)} · {game.best ? m["scores.record"] : help(game.hints)}</span>
            <b class="time">{clockTime(game.time)}</b>
          </li>
        {/each}
      </ul>
      <button class="button reset" onclick={() => dialog?.showModal()}>{m["scores.reset"]}</button>
    {:else}
      <p>{m["scores.none"]}</p>
    {/if}
  </section>

  <dialog class="leaf" bind:this={dialog} aria-labelledby="reset">
    <h2 id="reset">{m["scores.resetTitle"]}</h2>
    <p>{m["scores.resetText"]}</p>
    <div class="pair">
      <button class="button" onclick={() => dialog?.close()}>{m["scores.keep"]}</button>
      <button class="button main" onclick={reset}>{m["scores.resetYes"]}</button>
    </div>
  </dialog>
</Page>

<style>
  .totals {
    grid-template-columns: repeat(3, 1fr);
    text-align: center;
    line-height: 1.25;
  }

  .totals b {
    display: block;
    font: 700 2.2rem/1.1 var(--title);
  }

  ul {
    gap: 0;
    margin: 0;
    list-style: none;
  }

  ul:not(.leaf) {
    padding: 0;
  }

  li + li {
    border-top: 1.5px solid var(--line);
  }

  .level {
    display: grid;
    grid-template-columns: 2.6rem minmax(0, 1fr) auto;
    gap: 0.9rem;
    align-items: center;
    padding: 0.6rem 0;
  }

  .seal {
    width: 2.6rem;
    height: 2.6rem;
    font: 700 1.3rem/2.6rem var(--title);
    text-align: center;
  }

  .name {
    display: block;
    font: 700 1.45rem/1.15 var(--title);
  }

  .best {
    display: grid;
    text-align: right;
  }

  .time {
    font-weight: 800;
    font-variant-numeric: tabular-nums;
  }

  .best .time {
    font-size: 1.3rem;
    line-height: 1.2;
  }

  .level .button {
    display: grid;
    place-items: center;
    padding-inline: 1rem;
  }

  .game {
    display: flex;
    flex-wrap: wrap;
    gap: 0 0.7rem;
    align-items: baseline;
    padding: 0.5rem 0;
  }

  .game .time {
    margin-left: auto;
  }

  .reset {
    justify-self: start;
    padding-inline: 1rem;
  }

  dialog {
    max-width: min(26rem, calc(100vw - 2rem));
    border: 0;
  }

  dialog:not([open]) {
    display: none;
  }

  dialog::backdrop {
    background: #0d0a2ecc;
  }

  .pair {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 0.6rem;
  }
</style>
