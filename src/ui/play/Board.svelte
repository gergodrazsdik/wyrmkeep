<!-- SPDX-License-Identifier: GPL-3.0-or-later -->
<!-- The squares on the glass. One tab stop: the arrow keys move between them. -->
<script module lang="ts">
  /** Games whose twists have been shown. The board comes and goes with a pause. */
  const greeted = new WeakSet<Play>();
</script>

<script lang="ts">
  import cross from "../../assets/marks/cross.webp";
  import dot from "../../assets/marks/dot.webp";
  import wraith from "../../assets/carving/wraith.webp";
  import { SILHOUETTES } from "../../assets/silhouettes";
  import type { BoardEffects } from "../../effects/board";
  import { paintGlass } from "../../effects/glass";
  import { ray } from "../../engine";
  import { changesBetween, type Changes } from "../../game/changes";
  import type { Play } from "../../game/play.svelte";
  import type { Catalogue } from "../../i18n/messages";
  import ClueArt from "./ClueArt.svelte";
  import { EMBLEMS } from "../emblems";
  import { GLASS } from "./colours";
  import { untrack } from "svelte";
  import { cluesOf, inFog, squareLabel } from "./labels";

  interface Props {
    play: Play;
    m: Catalogue;
    /** Show a dot on the squares the dragons guard. */
    dots: boolean;
    /** A new puzzle is being made. */
    busy: boolean;
    /** What brings the board to life. Without it, dragons and portals are still pictures. */
    effects: typeof BoardEffects | undefined;
    /** Told what each move did. */
    onmove: (changes: Changes) => void;
  }
  const { play, m, dots, busy, effects, onmove }: Props = $props();

  const size = $derived(play.puzzle.size);
  /** The numbers of the rows, and of the columns. */
  const lines = $derived([...Array(size).keys()]);
  const clues = $derived(cluesOf(play));
  const step = $derived(play.hint?.step);
  const hauntedSquare = $derived(
    play.solved && play.haunted !== undefined
      ? play.puzzle.chambers.findIndex((chamber, cell) => chamber === play.haunted && !clues.has(cell))
      : -1,
  );

  let board = $state<HTMLElement>();
  let canvas = $state<HTMLCanvasElement>();
  let under = $state<HTMLCanvasElement>();
  let over = $state<HTMLCanvasElement>();
  let width = $state(0);
  let alive = $state.raw<BoardEffects>();
  /** The square that Tab goes to. */
  let current = $state(0);

  $effect(() => {
    if (!canvas || !width) return;
    paintGlass(
      canvas,
      {
        size,
        seed: play.puzzle.seed,
        chambers: play.puzzle.chambers.map((chamber, cell) => (inFog(play, cell) ? undefined : chamber)),
        colours: play.colours.map((colour) => GLASS[colour]),
        shaped: new Set(play.puzzle.shapes.map(({ chamber }) => chamber)),
      },
      width,
      Math.min(2, window.devicePixelRatio),
    );
  });

  // The effects: started and stopped, fitted to the glass, and told about every move.
  // A puzzle that comes while they run rolls in behind smoke.
  let unveil = untrack(() => effects !== undefined);
  let told: BoardEffects | undefined;
  let before = untrack(() => play.position);
  $effect(() => {
    if (!effects || !under || !over) return;
    const { puzzle } = play;
    const plan = {
      size,
      fog: puzzle.fog,
      beams: puzzle.lanterns.map(
        ({ cell, direction }) => [cell, ray(cell, direction, puzzle.size).at(-1) ?? cell] as const,
      ),
      portals: puzzle.portals.flat(),
    };
    const running = new effects(
      under,
      over,
      plan,
      untrack(() => play.solved),
    );
    alive = running;
    return () => {
      running.stop();
      alive = undefined;
    };
  });
  $effect(() => {
    if (width) alive?.resize(width);
  });
  $effect(() => {
    const { position } = play;
    const view = {
      dragons: position.dragons,
      clashing: play.clashing,
      beckoning: step?.place ?? [],
      wraith: hauntedSquare === -1 ? undefined : hauntedSquare,
      solved: play.solved,
    };
    const changes = changesBetween(play.puzzle, play.layout, before, position);
    if (position !== before) onmove(changes);
    if (alive) {
      alive.show(view, alive === told ? changes : undefined);
      if (unveil) alive.unveil();
      untrack(greet);
      unveil = false;
      told = alive;
    }
    before = position;
  });

  /** At the start of a game, its twists show their emblems. */
  function greet() {
    if (greeted.has(play)) return;
    greeted.add(play);
    const { dragons, marks } = play.position;
    if (play.history.length + play.hints + dragons.length + marks.length > 0) return;
    alive?.greet(play.puzzle.twists.map((twist) => EMBLEMS[twist]));
  }

  function squareAt(event: PointerEvent): number | undefined {
    const target = document.elementFromPoint(event.clientX, event.clientY)?.closest<HTMLElement>("[data-square]");
    return target && board?.contains(target) ? Number(target.dataset.square) : undefined;
  }

  let pointer: number | undefined;
  function down(event: PointerEvent) {
    const cell = squareAt(event);
    if (event.button !== 0 || !event.isPrimary || busy || cell === undefined) return;
    pointer = event.pointerId;
    current = cell;
    play.press(cell);
  }
  function move(event: PointerEvent) {
    if (event.pointerId !== pointer) return;
    const cell = squareAt(event);
    if (cell !== undefined) play.drag(cell);
  }
  function up(event: PointerEvent) {
    if (event.pointerId !== pointer) return;
    pointer = undefined;
    play.release(event.type === "pointerup" ? squareAt(event) : undefined);
  }

  /** What a key did, for screen readers: they don't read a square's new name while the focus stays on it. */
  let said = $state("");
  const say = (cell: number) => {
    said = squareLabel(play, cell, clues.get(cell), dots, m);
  };

  /** Screen readers click without a pointer. */
  function click(event: MouseEvent, cell: number) {
    if (event.detail !== 0 || busy) return;
    play.tap(cell);
    say(cell);
  }

  function key(event: KeyboardEvent, cell: number) {
    if (event.ctrlKey || event.metaKey || event.altKey || busy) return;
    const row = Math.floor(cell / size);
    const column = cell % size;
    const to = (r: number, c: number) => {
      current = ((r + size) % size) * size + ((c + size) % size);
      board?.querySelector<HTMLElement>(`[data-square="${current}"]`)?.focus();
    };
    switch (event.key.length === 1 ? event.key.toLowerCase() : event.key) {
      case "ArrowUp":
        to(row - 1, column);
        break;
      case "ArrowDown":
        to(row + 1, column);
        break;
      case "ArrowLeft":
        to(row, column - 1);
        break;
      case "ArrowRight":
        to(row, column + 1);
        break;
      case "Home":
        to(row, 0);
        break;
      case "End":
        to(row, size - 1);
        break;
      case "x":
        play.toggle(cell, "mark");
        say(cell);
        break;
      case "d":
        play.toggle(cell, "dragon");
        say(cell);
        break;
      default:
        return;
    }
    event.preventDefault();
  }

  /** An arrow brings the focus to the board from anywhere that has no use for it. */
  function arrow(event: KeyboardEvent) {
    if (!event.key.startsWith("Arrow") || event.ctrlKey || event.metaKey || event.altKey || busy) return;
    if (event.target instanceof Element && event.target.closest("[data-square], input, [popover]")) return;
    board?.querySelector<HTMLElement>("[data-square][tabindex='0']")?.focus();
    event.preventDefault();
  }
</script>

<svelte:window onkeydown={arrow} onpointermove={move} onpointerup={up} onpointercancel={up} />

<div class={["stage", { busy }]} bind:clientWidth={width}>
  <canvas bind:this={canvas} aria-hidden="true"></canvas>
  {#if effects}<canvas bind:this={under} aria-hidden="true"></canvas>{/if}
  <div
    class="board"
    role="grid"
    tabindex="-1"
    aria-label={m["play.board"]}
    bind:this={board}
    onpointerdown={down}
    oncontextmenu={(event) => {
      event.preventDefault();
    }}
    style:grid-template-columns="repeat({size}, 1fr)"
  >
    {#each lines as row (row)}
      <div class="row" role="row">
        {#each lines as column (column)}
          {const cell = $derived(row * size + column)}
          {const clue = $derived(clues.get(cell))}
          {const content = $derived(play.contentOf(cell))}
          <button
            type="button"
            role="gridcell"
            data-square={cell}
            tabindex={cell === Math.min(current, size * size - 1) ? 0 : -1}
            aria-label={squareLabel(play, cell, clue, dots, m)}
            class={{
              clash: play.clashing.has(cell),
              wrong: play.checked?.wrong.includes(cell),
              look: step?.cells.includes(cell),
              out: step?.out.includes(cell),
              place: step?.place.includes(cell),
            }}
            onclick={(event) => {
              click(event, cell);
            }}
            onkeydown={(event) => {
              key(event, cell);
            }}
          >
            {#if clue}<ClueArt {clue} still={!alive} />{/if}
            {#if content === "dragon" && !alive}
              <svg class="dragon" viewBox="-20 -20 552 552" aria-hidden="true">
                <path d={SILHOUETTES.dragon} />
                <ellipse cx="319" cy="72" rx="17" ry="10" transform="rotate(20 319 72)" fill="#ffd24a" />
                <ellipse cx="321" cy="72" rx="4" ry="9" fill="#180810" />
              </svg>
            {:else if cell === hauntedSquare && !alive}
              <img class="wraith" src={wraith} alt="" />
            {:else if content === "mark"}
              <img class="cross" src={cross} alt="" />
            {:else if !play.isBlocked(cell) && play.guarded.has(cell) && (dots || play.hint)}
              <img class={{ aside: clue }} src={dot} alt="" />
            {/if}
          </button>
        {/each}
      </div>
    {/each}
  </div>
  {#if effects}<canvas class="over" bind:this={over} aria-hidden="true"></canvas>{/if}
</div>

<p class="unseen" role="status">{said}</p>

<style>
  .stage {
    position: relative;
    aspect-ratio: 1;
    animation: appear 0.35s ease-out;
  }

  @keyframes appear {
    from {
      opacity: 0;
    }
  }

  .busy {
    opacity: 0.35;
    transition: opacity 0.3s 0.15s;
  }

  canvas,
  .board {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
  }

  /* Fire and smoke reach past the glass (MARGIN in effects/board.ts). */
  .over {
    inset: -16%;
    width: 132%;
    height: 132%;
    pointer-events: none;
  }

  .board {
    display: grid;
    /* A finger on the board draws; it doesn't scroll. */
    touch-action: none;
    user-select: none;
    -webkit-user-select: none;
  }

  .row {
    display: contents;
  }

  button {
    position: relative;
    min-width: 0;
    padding: 0;
    border: 0;
    background: none;
    cursor: pointer;
    -webkit-tap-highlight-color: transparent;
  }

  button:focus-visible {
    z-index: 1;
    outline: 3px solid #fff;
    outline-offset: -4px;
    box-shadow: inset 0 0 0 6px var(--lead);
  }

  @media (hover: hover) {
    button:hover {
      background: #ffffff2b;
    }
  }

  .look {
    box-shadow:
      inset 0 0 0 3px #fff,
      inset 0 0 0 5px var(--lead);
  }

  .out {
    background: repeating-linear-gradient(135deg, #1a0f24b8 0 5px, #1a0f2466 5px 10px);
  }

  .place {
    background: radial-gradient(circle, #fff 10%, #fff8 75%);
    box-shadow: inset 0 0 0 4px var(--wine);
  }

  .clash {
    background: radial-gradient(circle, #c4142d66, #8e0a1fe0);
  }

  .wrong {
    box-shadow:
      inset 0 0 0 4px var(--bad),
      inset 0 0 0 6px #fff;
  }

  img,
  .dragon {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    pointer-events: none;
  }

  .cross {
    transform: scale(0.9);
  }

  /* On a portal the dot moves to the corner. */
  .aside {
    transform: translate(37%, 37%);
  }

  .dragon {
    overflow: visible;
    fill: #1d0d22;
    stroke: #f3d9b0;
    stroke-width: 7;
    paint-order: stroke;
    filter: drop-shadow(0 0 4px #ffeccbcc) drop-shadow(0 2px 3px #12041ccc);
  }

  .dragon ellipse {
    stroke: none;
  }

  .wraith {
    inset: -18%;
    width: 136%;
    height: 136%;
  }

  @media (prefers-reduced-motion: reduce) {
    .stage {
      animation: none;
    }

    .busy {
      transition: none;
    }
  }
</style>
