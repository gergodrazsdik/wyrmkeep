<!-- SPDX-License-Identifier: GPL-3.0-or-later -->
<!--
  The game: the keep with its board, and beside it the parchment with the tools and the rules. The
  address says what to play (src/game/link.ts): one puzzle, or any new one of a level, or without
  either the saved game. Once the puzzle is known, the address becomes its link.
-->
<script lang="ts">
  import { onMount, tick, untrack } from "svelte";
  import { soundsOf } from "../../audio/sounds";
  import type { Level } from "../../engine";
  import type { Changes } from "../../game/changes";
  import { Game, SAVE_EVERY, savedGame } from "../../game/game.svelte";
  import { levelLink, puzzleLink, readLink } from "../../game/link";
  import { fill } from "../../i18n/messages";
  import Icon from "../components/Icon.svelte";
  import Sound from "../components/Sound.svelte";
  import { docs } from "../docs";
  import { engine, makeAhead, newSeed } from "../engine";
  import Keep from "../Keep.svelte";
  import { living } from "../living.svelte";
  import { prefs } from "../prefs.svelte";
  import { router, type Route } from "../router.svelte";
  import { player } from "../sound";
  import { clockTime } from "../time";
  import Board from "./Board.svelte";
  import type { Casting } from "./casting";
  import CastingWindow from "./Casting.svelte";
  import Coach from "./Coach.svelte";
  import Paused from "./Paused.svelte";
  import Rules from "./Rules.svelte";
  import Solved from "./Solved.svelte";

  const { route }: { route: Route } = $props();
  const m = $derived(prefs.m);

  let game = $state.raw<Game>();
  /** The level being played or made. */
  let level = $state<Level>("novice");
  let casting = $state.raw<Casting | undefined>();
  /** The link's puzzle is from another version of the generator. */
  let stale = $state(false);
  let paused = $state(false);
  let hidden = $state(document.hidden);
  let move = $state.raw<Changes>();
  let pauseButton = $state<HTMLButtonElement>();

  const play = $derived(game?.play);
  const busy = $derived(casting !== undefined && !casting.failed);
  const ready = $derived(play !== undefined && !busy && !paused);
  const link = $derived(play ? puzzleLink(play.puzzle.level, play.puzzle.seed, play.puzzle.version) : "/");
  const time = $derived(clockTime(game?.time ?? 0));

  function begin(next: Game) {
    game?.clock.stop();
    game = next;
    casting = undefined;
    const { puzzle } = next.play;
    level = puzzle.level;
    router.amend(puzzleLink(level, puzzle.seed, puzzle.version));
    makeAhead(level);
  }

  /** Makes a puzzle. The one before stays on the board until it is there. */
  async function cast(seed: number) {
    let current: Casting = { attempt: 0, failed: false };
    casting = current;
    game?.clock.stop();
    // A later cast takes over, and so does another screen.
    const isMine = () => casting === current;
    try {
      const puzzle = await engine.generate(level, seed, (attempt) => {
        if (isMine()) casting = current = { attempt, failed: false };
      });
      if (!isMine()) return;
      if (game) player.play("new");
      begin(new Game(puzzle, docs));
    } catch {
      if (isMine()) casting = { attempt: 0, failed: true };
    }
  }

  function load() {
    const asked = readLink(route.params);
    game?.save();
    paused = false;
    // A game that was begun before the generator changed goes on.
    const named = asked.kind === "puzzle" || asked.kind === "other-version";
    const saved = asked.kind === "level" ? undefined : savedGame(docs, named ? asked : undefined);
    stale = asked.kind === "other-version" && !saved;
    if (asked.kind !== "none") ({ level } = asked);
    if (stale) game = undefined;
    if (stale) return;
    if (saved) begin(new Game(saved.puzzle, docs, saved));
    else if (asked.kind === "none") router.go("/", { replace: true, sheet: "new" });
    else void cast(asked.kind === "puzzle" ? asked.seed : newSeed(level));
  }
  const next = () => {
    router.go(levelLink(level), { replace: true });
  };

  $effect(() => {
    if (route.visit >= 0) untrack(load);
  });
  onMount(() => () => {
    casting = undefined;
    game?.clock.stop();
    game?.save();
  });

  // The sky and the effects load once there is a board to play on.
  $effect(() => {
    if (!play) return;
    living.loadKeep();
    if (prefs.effects) living.loadBoard();
  });

  $effect(() => {
    if (play?.hint) player.play("hint");
  });
  $effect(() => {
    if (play?.checked) player.play(play.checked.wrong.length > 0 ? "wrong" : "right");
  });

  // The clock runs while there is something to solve and the page is in view.
  $effect(() => {
    if (ready && !play?.solved && !hidden) game?.clock.start();
    else game?.clock.stop();
  });

  /** Saves after each move and hint, and now and then for the time. */
  const saveAt = (...moment: readonly unknown[]) => {
    if (moment.length > 0) untrack(() => game?.save());
  };
  $effect(() => {
    if (game) saveAt(game.play.position, game.play.hints, Math.floor(game.clock.seconds / SAVE_EVERY));
  });
  $effect(() => {
    if (play?.solved) untrack(() => game?.finish());
  });

  function resume() {
    paused = false;
    // The button is disabled until then.
    void tick().then(() => pauseButton?.focus({ preventScroll: true }));
  }
  function reveal() {
    resume();
    game?.reveal();
  }

  const hint = () => void play?.askHint((position) => engine.hint(position)).catch(() => undefined);

  function key(event: KeyboardEvent) {
    if (event.altKey) return;
    const pressed = event.key.toLowerCase();
    const plain = !event.ctrlKey && !event.metaKey;
    if (pressed === "p" && plain && (ready || paused) && !play?.solved) {
      if (paused) resume();
      else paused = true;
    } else if (!ready) return;
    else if (pressed === "z" && !event.shiftKey) play?.undo();
    else if (pressed === "h" && plain) hint();
    else return;
    event.preventDefault();
  }
</script>

<svelte:window onkeydown={key} onpagehide={() => game?.save()} />
<svelte:document
  onvisibilitychange={() => {
    hidden = document.hidden;
    if (hidden) game?.save();
  }}
/>

<main>
  <div class="hold">
    <div class="keep">
      <Keep
        {m}
        title={fill(m["play.title"], { level: m[`level.${level}`] })}
        size={paused || stale ? 0 : (play?.puzzle.size ?? 7)}
        effects={living.keep}
        moving={prefs.effects}
        {move}
      >
        {#if stale}
          <div class="pane">
            <p>{m["play.stale"]}</p>
            <a class="button main" href={levelLink(level)}>{m["play.staleNew"]}</a>
          </div>
        {:else if game && paused}
          <Paused {game} {m} {link} onresume={resume} onreveal={reveal} />
        {:else if play}
          {#key play}<Board
              {play}
              {m}
              dots={prefs.dots}
              {busy}
              effects={prefs.effects ? living.board : undefined}
              onmove={(changes: Changes) => {
                move = changes;
                for (const sound of soundsOf(changes)) player.play(sound);
              }}
            />{/key}
        {:else}
          <CastingWindow moving={prefs.effects && casting?.failed !== true} />
        {/if}
      </Keep>
    </div>
  </div>

  <div class="book">
    <section class="leaf" aria-label={m["play.game"]}>
      <div class="status">
        <a class="round" href="/" aria-label={m["nav.home"]}><Icon name="home" /></a>
        <div class="what">
          <b>{m[`level.${level}`]}</b>
          <span class="time" role="timer" aria-label={m["play.time"]}>{time}</span>
        </div>
        <Sound />
        <button
          class="round"
          aria-label={m["play.pause"]}
          disabled={!ready || play?.solved}
          bind:this={pauseButton}
          onclick={() => {
            paused = true;
          }}
        >
          <Icon name="pause" />
        </button>
      </div>
      {#if game?.recorded}
        <Solved recorded={game.recorded} {m} {link} {next} />
      {:else}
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
            disabled={!ready || play?.solved || play?.history.length === 0}
            onclick={() => {
              play?.undo();
            }}
          >
            {m["play.undo"]}
          </button>
          <button
            class="button"
            disabled={!ready}
            onclick={() => {
              game?.restart();
            }}
          >
            {m["play.restart"]}
          </button>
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
        {#if !stale}<Coach {play} {casting} {m} language={prefs.language} {next} />{/if}
      {/if}
    </section>
    {#if play}<Rules {play} {m} />{/if}
  </div>
</main>

<style>
  main {
    display: grid;
    gap: 1.1rem;
    max-width: 71rem;
    margin: 0 auto;
    padding: max(1rem, env(safe-area-inset-top)) 1rem 2.5rem;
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

  .book {
    display: grid;
    gap: 1.1rem;
    align-content: start;
  }

  .status {
    display: flex;
    align-items: center;
    gap: 0.75rem;
  }

  .what {
    display: flex;
    flex: 1;
    align-items: center;
    justify-content: space-between;
    min-width: 0;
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
    /* A long word gets more room than a short one. */
    grid-template-columns: repeat(4, minmax(2.75rem, auto));
    gap: 0.45rem;
  }

  @media (max-width: 480px) {
    /* The frame reaches almost to the screen's edge. */
    .keep {
      width: calc(100% + 1.25rem);
      margin: 0 -0.625rem;
    }

    /* Between three buttons there is room for one of them at a time. */
    .status {
      gap: 0.45rem;
    }

    .what {
      display: grid;
    }

    .status b {
      font-size: 1.45rem;
    }

    .time {
      font-size: 1.05rem;
      line-height: 1.2;
    }

    .tools .button {
      padding-inline: 0.1rem;
      font-size: 0.95rem;
    }
  }

  @media (max-width: 340px) {
    .tools {
      gap: 0.3rem;
    }

    .tools .button {
      font-size: 0.85rem;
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
