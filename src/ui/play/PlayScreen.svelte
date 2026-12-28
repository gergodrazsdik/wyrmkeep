<!-- SPDX-License-Identifier: GPL-3.0-or-later -->
<!-- The game: the keep with its board, and beside it the parchment with the tools, the rules and a new puzzle. -->
<script lang="ts">
  import { untrack } from "svelte";
  import { Player, type Volumes } from "../../audio/player";
  import { soundsOf } from "../../audio/sounds";
  import type { BoardEffects } from "../../effects/board";
  import type { KeepEffects } from "../../effects/keep";
  import { MAX_SEED, type Level } from "../../engine";
  import { Clock } from "../../game/clock.svelte";
  import type { Changes } from "../../game/changes";
  import { HINT_PENALTY, Play } from "../../game/play.svelte";
  import { fill, type Catalogue, type Language } from "../../i18n/messages";
  import type { EngineClient } from "../../worker/client";
  import Board from "./Board.svelte";
  import type { Casting } from "./casting";
  import Coach from "./Coach.svelte";
  import Keep from "./Keep.svelte";
  import NewPuzzle from "./NewPuzzle.svelte";
  import Rules from "./Rules.svelte";
  import { clockTime } from "./time";

  const { engine, m, language }: { engine: EngineClient; m: Catalogue; language: Language } = $props();

  let play = $state.raw<Play>();
  let clock = $state.raw(new Clock());
  let casting = $state.raw<Casting | undefined>();
  let level = $state<Level>("novice");
  let dots = $state(true);
  let effects = $state(!matchMedia("(prefers-reduced-motion: reduce)").matches);
  let living = $state.raw<typeof BoardEffects>();
  let painter = $state.raw<typeof KeepEffects>();
  let move = $state.raw<Changes>();
  /** The seed of the puzzle being made ahead, by level. */
  let ahead: { level: Level; seed: number } | undefined;
  let keep = $state<HTMLElement>();

  const randomSeed = () => Math.floor(Math.random() * (MAX_SEED + 1));
  const busy = $derived(casting !== undefined && !casting.failed);
  const ready = $derived(play !== undefined && !busy);
  const time = $derived(clockTime(clock.seconds + (play?.hints ?? 0) * HINT_PENALTY));

  async function cast(next: Level) {
    const seed = ahead?.level === next ? ahead.seed : randomSeed();
    const mine: Casting = { attempt: 0, failed: false };
    casting = mine;
    clock.stop();
    // A later cast takes over.
    let current = mine;
    const isMine = () => casting === current;
    try {
      const puzzle = await engine.generate(next, seed, (attempt) => {
        if (isMine()) casting = current = { attempt, failed: false };
      });
      if (!isMine()) return;
      if (play) player.play("new");
      play = new Play(puzzle);
      clock = new Clock();
      casting = undefined;
      ahead = { level: next, seed: randomSeed() };
      engine.makeAhead(ahead.level, ahead.seed);
    } catch {
      if (isMine()) casting = { attempt: 0, failed: true };
    }
  }
  void cast("novice");

  // The sky and the effects load once there is a board to play on. Without them there are still pictures.
  $effect(() => {
    if (!play || painter) return;
    import("../../effects/keep").then(
      (loaded) => {
        painter = loaded.KeepEffects;
      },
      () => undefined,
    );
  });
  $effect(() => {
    if (!effects || !play || living) return;
    import("../../effects/board").then(
      (loaded) => {
        living = loaded.BoardEffects;
      },
      () => undefined,
    );
  });

  let hidden = $state(document.hidden);
  let volumes = $state.raw<Volumes>({ effects: 0.8, ambience: 0.6 });
  const player = new Player(untrack(() => volumes));
  $effect(() => {
    player.volumes = volumes;
  });
  $effect(() => {
    player.hidden = hidden;
  });
  $effect(() => {
    if (play?.hint) player.play("hint");
  });
  $effect(() => {
    if (play?.checked) player.play(play.checked.wrong.length > 0 ? "wrong" : "right");
  });

  // The clock runs while there is something to solve and the page is in view.
  $effect(() => {
    if (ready && !play?.solved && !hidden) clock.start();
    else clock.stop();
  });

  const hint = () => void play?.askHint((position) => engine.hint(position)).catch(() => undefined);
  function restart() {
    play?.restart();
    clock.stop();
    clock = new Clock();
  }

  function key(event: KeyboardEvent) {
    if (!ready || event.altKey) return;
    const pressed = event.key.toLowerCase();
    if (pressed === "z" && !event.shiftKey) play?.undo();
    else if (pressed === "h" && !event.ctrlKey && !event.metaKey) hint();
    else return;
    event.preventDefault();
  }
</script>

<svelte:window
  onkeydown={(event: KeyboardEvent) => {
    player.wake();
    key(event);
  }}
  onpointerup={() => {
    player.wake();
  }}
/>
<svelte:document
  onvisibilitychange={() => {
    hidden = document.hidden;
  }}
/>

<main>
  <div class="hold" bind:this={keep}>
    <div class="keep">
      <Keep {m} size={play?.puzzle.size ?? 7} effects={painter} moving={effects} {move}>
        {#if play}
          {#key play}<Board
              {play}
              {m}
              {dots}
              {busy}
              effects={effects ? living : undefined}
              onmove={(changes: Changes) => {
                move = changes;
                for (const sound of soundsOf(changes)) player.play(sound);
              }}
            />{/key}
        {:else}
          <div class="empty"></div>
        {/if}
      </Keep>
    </div>
  </div>

  <div class="book">
    <section class="leaf" aria-label={m["play.game"]}>
      <div class="status">
        <b>{m[`level.${play?.puzzle.level ?? "novice"}`]}</b>
        <span class="time" role="timer" aria-label={m["play.time"]}>{time}</span>
      </div>
      <p class="quiet">
        {#if play}
          {fill(m["play.placed"], { placed: play.position.dragons.length, total: play.puzzle.size })} · {play.puzzle.twists
            .map((twist) => m[`twist.${twist}`])
            .join(" + ") || m["play.plain"]}
        {/if}
      </p>
      <div class="tools">
        <button
          class="button"
          disabled={!ready || play?.history.length === 0}
          onclick={() => {
            play?.undo();
          }}
        >
          {m["play.undo"]}
        </button>
        <button class="button" disabled={!ready} onclick={restart}>{m["play.restart"]}</button>
        <button
          class="button"
          disabled={!ready || play?.solved}
          onclick={() => {
            play?.check();
          }}
        >
          {m["play.check"]}
        </button>
        <button class="button main" disabled={!ready || play?.solved} onclick={hint}>{m["play.hint"]}</button>
      </div>
      <Coach {play} {casting} {time} {m} {language} next={() => void cast(play?.puzzle.level ?? level)} />
    </section>
    {#if play}<Rules {play} {m} bind:dots bind:effects bind:volumes />{/if}
    <NewPuzzle
      {m}
      bind:level
      cast={() => {
        void cast(level);
        keep?.scrollIntoView({ block: "nearest" });
      }}
    />
  </div>
</main>

<style>
  main {
    display: grid;
    gap: 1.1rem;
    max-width: 71rem;
    margin: 0 auto;
    padding: 1rem 1rem 2.5rem;
    overflow-x: clip;
  }

  .hold,
  .book {
    min-width: 0;
  }

  .keep {
    width: 100%;
    max-width: 39rem;
    margin: 0 auto;
  }

  .empty {
    aspect-ratio: 1;
    background: var(--lead);
  }

  .book {
    display: grid;
    gap: 1.1rem;
    align-content: start;
  }

  .status {
    display: flex;
    justify-content: space-between;
    align-items: baseline;
    gap: 1rem;
  }

  .status b {
    font: 700 1.6rem/1.1 var(--title);
  }

  .time {
    font-size: 1.3rem;
    font-weight: 800;
    font-variant-numeric: tabular-nums;
  }

  .tools {
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    gap: 0.45rem;
  }

  @media (max-width: 480px) {
    /* The frame reaches almost to the screen's edge. */
    .keep {
      width: calc(100% + 1.25rem);
      margin: 0 -0.625rem;
    }

    /* "Ellenőrzés" is a long word. */
    .tools .button {
      padding-inline: 0;
      font-size: 0.95rem;
    }
  }

  /* Side by side: the whole keep fits the height and stays while the parchment scrolls. */
  @media (min-width: 940px), (orientation: landscape) and (min-width: 700px) {
    main {
      grid-template-columns: minmax(0, 1.12fr) minmax(0, 1fr);
      gap: 2rem;
      padding-top: 1.5rem;
    }

    .keep {
      position: sticky;
      top: 1rem;
      max-width: min(39rem, calc((100vh - 3.5rem) * 0.73));
    }
  }

  /* A phone on its side: the board fills the height, and the sky scrolls away above it. */
  @media (orientation: landscape) and (min-width: 700px) and (max-height: 500px) {
    .keep {
      --width: min(46vw, 110vh);

      top: calc(var(--width) * -0.42);
      max-width: var(--width);
    }
  }
</style>
