<!-- SPDX-License-Identifier: GPL-3.0-or-later -->
<!-- A small line drawing for a button. The button says in words what it does. -->
<script lang="ts" module>
  const ICONS = {
    back: "M15 4l-8 8 8 8",
    home: "M4 21V8h3V5h3v3h4V5h3v3h3v13zM10 21v-5a2 2 0 0 1 4 0v5",
    pause: "M8 5v14M16 5v14",
    play: "M8 5l11 7-11 7z",
    sound: "M4 9.5v5h3.5l5 4.5V5l-5 4.5zM16 9a4.2 4.2 0 0 1 0 6M18.6 6.2a8.2 8.2 0 0 1 0 11.6",
    muted: "M4 9.5v5h3.5l5 4.5V5l-5 4.5zM16.5 9.5l5 5M21.5 9.5l-5 5",
    settings:
      "M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.2 2.2M16.2 16.2l2.2 2.2M5.6 18.4l2.2-2.2M16.2 7.8l2.2-2.2",
  } as const;
  export type IconName = keyof typeof ICONS;
</script>

<script lang="ts">
  const { name }: { name: IconName } = $props();
</script>

<svg viewBox="0 0 24 24" aria-hidden="true"><path d={ICONS[name]} /></svg>

<style>
  svg {
    display: block;
    width: 1.5rem;
    height: 1.5rem;
    fill: none;
    stroke: currentcolor;
    stroke-width: 2.2;
    stroke-linecap: round;
    stroke-linejoin: round;
  }
</style>
