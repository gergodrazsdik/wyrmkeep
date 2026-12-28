<!-- SPDX-License-Identifier: GPL-3.0-or-later -->
<!-- The window: the night sky with the title, the carved oak frame, and the board in it. -->
<script lang="ts">
  import { untrack, type Snippet } from "svelte";
  import type { KeepEffects } from "../effects/keep";
  import type { Changes } from "../game/changes";
  import frame from "../assets/carving/frame.webp";
  import castle from "../assets/castle.svg";
  import type { Catalogue } from "../i18n/messages";
  import { PARTS, WINDOWS } from "../assets/frame";

  interface Props {
    m: Catalogue;
    /** The screen's heading, for screen readers. */
    title: string;
    /** Rows and columns to letter and number; 0 for none. */
    size: number;
    /** What paints the sky and the ivy. Until it is there, a simpler sky stands in. */
    effects: typeof KeepEffects | undefined;
    /** Whether the painted sky and the carvings move. */
    moving: boolean;
    /** What the last move did. */
    move: Changes | undefined;
    children: Snippet;
  }
  const { m, title, size, effects, moving, move, children }: Props = $props();

  const lines = $derived(Array.from({ length: size }, (_, i) => i));

  let scene = $state<HTMLCanvasElement>();
  let sky = $state<HTMLCanvasElement>();
  let over = $state<HTMLCanvasElement>();
  let width = $state(0);
  let height = $state(0);
  let alive = $state.raw<KeepEffects>();

  $effect(() => {
    if (!effects || !scene || !sky || !over) return;
    let running: KeepEffects | undefined;
    let stopped = false;
    effects.start(scene, sky, over, moving).then(
      (started) => {
        running = started;
        if (stopped) started.stop();
        else alive = started;
      },
      () => undefined,
    );
    return () => {
      stopped = true;
      running?.stop();
    };
  });
  $effect(() => {
    if (width && height) alive?.resize(width, height);
  });

  // The carved dragons hear what a move did on the board.
  $effect(() => {
    if (move) untrack(() => alive)?.react(move);
  });
</script>

<div class="keep" bind:clientWidth={width} bind:clientHeight={height}>
  {#if effects}
    <canvas class="painted" bind:this={scene} aria-hidden="true"></canvas>
    <canvas class="painted" bind:this={sky} aria-hidden="true"></canvas>
  {/if}
  <svg class="sky" viewBox="0 0 600 244" aria-hidden="true">
    <defs>
      <linearGradient id="night" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#0d0a2e" />
        <stop offset=".45" stop-color="#3a1d63" />
        <stop offset=".78" stop-color="#a03c78" />
        <stop offset="1" stop-color="#f08a5c" />
      </linearGradient>
      <radialGradient id="moon">
        <stop offset="0" stop-color="#fff3dc" />
        <stop offset=".24" stop-color="#fff3dc" />
        <stop offset=".32" stop-color="#ffe2ba" stop-opacity=".45" />
        <stop offset="1" stop-color="#ffaaaa" stop-opacity="0" />
      </radialGradient>
      <linearGradient id="bone" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#fffaf0" />
        <stop offset=".55" stop-color="#f3d79c" />
        <stop offset="1" stop-color="#c98a3e" />
      </linearGradient>
      <clipPath id="arch"><path d="M56 249V199C89 125 188 90 300 90S511 125 544 199V249Z" /></clipPath>
    </defs>
    {#if !alive}
      <g clip-path="url(#arch)">
        <rect width="600" height="244" fill="url(#night)" />
        <circle cx="452" cy="152" r="80" fill="url(#moon)" />
        <image href={castle} x="60" y="100" width="480" height="170" preserveAspectRatio="none" />
      </g>
    {/if}
    <text class="edge" x="288" y="202">{m["app.name"]}</text>
    <text x="288" y="202">{m["app.name"]}</text>
  </svg>
  <h1>{title}</h1>
  <img class="frame" src={frame} alt="" width="1361" height="1792" />
  {#if !alive}
    <svg class="parts" viewBox="0 0 600 244" aria-hidden="true">
      {#each WINDOWS as [x = 0, y = 0, width = 0, height = 0], i (i)}
        <ellipse class="window" cx={x} cy={y} rx={width} ry={height} />
      {/each}
      {#each PARTS as { picture, x, y, width, height, eye } (picture)}
        <image href={picture} {x} {y} {width} {height} preserveAspectRatio="none" />
        {#if eye}
          <ellipse cx={eye[0]} cy={eye[1]} rx={eye[2]} ry={eye[2] * 0.78} fill="#ffc94d" />
        {/if}
      {/each}
    </svg>
  {/if}
  <div class="inside">
    <div class="columns" aria-hidden="true" style:grid-template-columns="repeat({size}, 1fr)">
      {#each lines as i (i)}<span>{String.fromCharCode(65 + i)}</span>{/each}
    </div>
    <div class="glass">
      <div class="rows" aria-hidden="true" style:grid-template-rows="repeat({size}, 1fr)">
        {#each lines as i (i)}<span>{i + 1}</span>{/each}
      </div>
      {@render children()}
    </div>
  </div>
  {#if effects}<canvas class="over" bind:this={over} aria-hidden="true"></canvas>{/if}
</div>

<style>
  .keep {
    position: relative;
    container-type: inline-size;
  }

  .painted {
    position: absolute;
    top: 0;
    left: 0;
    width: 100%;
    aspect-ratio: 600 / 244;
  }

  /* MARGIN in effects/keep.ts, on every side. */
  .over {
    --margin: calc(100cqw * 28 / 600);

    position: absolute;
    top: calc(var(--margin) * -1);
    left: calc(var(--margin) * -1);
    width: calc(100% + var(--margin) * 2);
    height: calc(100% + var(--margin) * 2);
    pointer-events: none;
  }

  .sky {
    position: relative;
    display: block;
    width: 100%;
    height: auto;
  }

  text {
    font: 700 66px var(--title);
    text-anchor: middle;
    fill: url("#bone");
    stroke: #1a0b26;
    stroke-width: 4;
    stroke-linejoin: round;
    paint-order: stroke;
  }

  text.edge {
    fill: none;
    stroke: rgb(18 7 28 / 50%);
    stroke-width: 13;
  }

  h1 {
    position: absolute;
    width: 1px;
    height: 1px;
    margin: 0;
    overflow: hidden;
    clip-path: inset(50%);
  }

  .frame {
    position: absolute;
    top: -1.705%;
    left: -4%;
    width: 108%;
    max-width: none;
    height: auto;
    pointer-events: none;
    filter: drop-shadow(0 10px 14px #0009);
  }

  .parts {
    position: absolute;
    top: 0;
    left: 0;
    width: 100%;
    height: auto;
    overflow: visible;
    pointer-events: none;
  }

  .window {
    fill: #ffd98c;
  }

  .inside {
    position: relative;
    padding: 0 10% 12%;
  }

  .columns {
    display: grid;
    align-items: center;
    aspect-ratio: 480 / 25;
    font-size: max(0.88rem, 3.5cqw);
    text-align: center;
  }

  .columns span {
    transform: translateY(0.085em);
  }

  .rows {
    position: absolute;
    top: 0;
    right: 100%;
    bottom: 0;
    display: grid;
    width: 2.6%;
    font-size: max(0.72rem, 2.9cqw);
  }

  .rows span {
    display: grid;
    place-items: center;
  }

  /* Cut into the wood. */
  span {
    color: #1c0803;
    font-weight: 800;
    line-height: 1.15;
    text-shadow:
      0.05em 0.075em 0.02em #ffe6bbd9,
      -0.03em -0.045em 0.05em #000a;
  }

  .glass {
    position: relative;
  }
</style>
