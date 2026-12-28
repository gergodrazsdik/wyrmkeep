<!-- SPDX-License-Identifier: GPL-3.0-or-later -->
<!-- The squares on the glass. One tab stop: the arrow keys move between them. -->
<script lang="ts">
  import cross from "../../assets/marks/cross.webp";
  import dot from "../../assets/marks/dot.webp";
  import wraith from "../../assets/carving/wraith.webp";
  import { SILHOUETTES } from "../../assets/silhouettes";
  import { paintGlass } from "../../effects/glass";
  import type { Play } from "../../game/play.svelte";
  import type { Catalogue } from "../../i18n/messages";
  import ClueArt from "./ClueArt.svelte";
  import { GLASS } from "./colours";
  import { cluesOf, inFog, squareLabel } from "./labels";

  interface Props {
    play: Play;
    m: Catalogue;
    /** Show a dot on the squares the dragons guard. */
    dots: boolean;
    /** A new puzzle is being made. */
    busy: boolean;
  }
  const { play, m, dots, busy }: Props = $props();

  const size = $derived(play.puzzle.size);
  const clues = $derived(cluesOf(play));
  const step = $derived(play.hint?.step);
  const hauntedSquare = $derived(
    play.solved && play.haunted !== undefined
      ? play.puzzle.chambers.findIndex((chamber, cell) => chamber === play.haunted && !clues.has(cell))
      : -1,
  );

  let board = $state<HTMLElement>();
  let canvas = $state<HTMLCanvasElement>();
  let width = $state(0);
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

  /** Screen readers click without a pointer. */
  function click(event: MouseEvent, cell: number) {
    if (event.detail === 0 && !busy) play.tap(cell);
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
      case "x":
        play.toggle(cell, "mark");
        break;
      case "d":
        play.toggle(cell, "dragon");
        break;
      default:
        return;
    }
    event.preventDefault();
  }
</script>

<svelte:window onpointermove={move} onpointerup={up} onpointercancel={up} />

<div class={["stage", { busy }]} bind:clientWidth={width}>
  <canvas bind:this={canvas} aria-hidden="true"></canvas>
  <div
    class="board"
    role="group"
    aria-label={m["play.board"]}
    bind:this={board}
    onpointerdown={down}
    oncontextmenu={(event) => {
      event.preventDefault();
    }}
    style:grid-template-columns="repeat({size}, 1fr)"
  >
    {#each play.puzzle.chambers.keys() as cell (cell)}
      {const clue = $derived(clues.get(cell))}
      {const content = $derived(play.contentOf(cell))}
      <button
        type="button"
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
        {#if clue}<ClueArt {clue} />{/if}
        {#if content === "dragon"}
          <svg class="dragon" viewBox="-20 -20 552 552" aria-hidden="true">
            <path d={SILHOUETTES.dragon} />
            <ellipse cx="319" cy="72" rx="17" ry="10" transform="rotate(20 319 72)" fill="#ffd24a" />
            <ellipse cx="321" cy="72" rx="4" ry="9" fill="#180810" />
          </svg>
        {:else if cell === hauntedSquare}
          <img class="wraith" src={wraith} alt="" />
        {:else if content === "mark"}
          <img src={cross} alt="" />
        {:else if !play.isBlocked(cell) && play.guarded.has(cell) && (dots || play.hint)}
          <img class={{ aside: clue }} src={dot} alt="" />
        {/if}
      </button>
    {/each}
  </div>
</div>

<style>
  .stage {
    position: relative;
    aspect-ratio: 1;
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

  .board {
    display: grid;
    /* A finger on the board draws; it doesn't scroll. */
    touch-action: none;
    user-select: none;
    -webkit-user-select: none;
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
    .busy {
      transition: none;
    }
  }
</style>
