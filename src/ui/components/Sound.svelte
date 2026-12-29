<!-- SPDX-License-Identifier: GPL-3.0-or-later -->
<!-- The sound button of every screen. It opens a small sheet with mute and the volumes. -->
<script lang="ts">
  import { prefs } from "../prefs.svelte";
  import Icon from "./Icon.svelte";
  import Volumes from "./Volumes.svelte";

  const m = $derived(prefs.m);
  const id = $props.id();
  /** The sheet's width, the room it needs, and its distance from the screen's edge, in pixels. */
  const WIDTH = 330;
  const HEIGHT = 350;
  const EDGE = 8;

  let button = $state<HTMLButtonElement>();
  let sheet = $state<HTMLElement>();
  let open = $state(false);
  let place = $state.raw({ top: "0", bottom: "auto", left: "0" });

  /** Under the button, or over it where there is more room; on a low screen, as high as it goes. */
  function lay() {
    const at = button?.getBoundingClientRect();
    if (!at) return;
    const left = `${Math.max(EDGE, Math.min(at.right, innerWidth - EDGE) - WIDTH)}px`;
    const under = innerHeight - at.bottom;
    const top = Math.max(EDGE, Math.min(at.bottom + EDGE, innerHeight - HEIGHT));
    place =
      under < HEIGHT && at.top >= HEIGHT
        ? { top: "auto", bottom: `${innerHeight - at.top + EDGE}px`, left }
        : { top: `${top}px`, bottom: "auto", left };
  }
</script>

<svelte:window onresize={() => sheet?.hidePopover()} />

<button
  class="round"
  aria-label={m["settings.sound"]}
  aria-expanded={open}
  popovertarget="{id}-sheet"
  bind:this={button}
>
  <Icon name={prefs.silent ? "muted" : "sound"} />
</button>
<div
  id="{id}-sheet"
  class="leaf sheet"
  popover="auto"
  role="group"
  aria-label={m["settings.sound"]}
  bind:this={sheet}
  onbeforetoggle={(event) => {
    if (event.newState !== "open") return;
    lay();
    open = true;
  }}
  ontoggle={(event) => {
    // Only now, because the browser first gives the focus back from what is in it.
    open = event.newState === "open";
  }}
  style:top={place.top}
  style:bottom={place.bottom}
  style:left={place.left}
  style:width="min({WIDTH}px, calc(100vw - {2 * EDGE}px))"
>
  {#if open}
    <button
      class={["button", "mute", { main: prefs.silent }]}
      aria-pressed={prefs.silent}
      onclick={() => {
        prefs.mute(!prefs.silent);
      }}
    >
      <Icon name={prefs.silent ? "muted" : "sound"} />
      {m["settings.mute"]}
    </button>
    <Volumes />
  {/if}
</div>

<style>
  .sheet {
    position: fixed;
    right: auto;
    max-height: calc(100dvh - 1rem);
    margin: 0;
    overflow-y: auto;
    border: 0;
    font: 400 1.0625rem/1.45 var(--body);
    text-align: left;
  }

  .sheet:not(:popover-open) {
    display: none;
  }

  .mute {
    display: flex;
    gap: 0.6rem;
    align-items: center;
    justify-content: center;
  }
</style>
