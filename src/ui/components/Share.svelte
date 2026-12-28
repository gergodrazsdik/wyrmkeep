<!-- SPDX-License-Identifier: GPL-3.0-or-later -->
<!-- Shares an address of this site. Where the system can't, it copies the address and says so for a moment. -->
<script lang="ts">
  import { prefs } from "../prefs.svelte";
  import { share } from "../share";

  const { href, label }: { href: string; label: string } = $props();
  const m = $derived(prefs.m);

  let said = $state("");
  let timer: ReturnType<typeof setTimeout> | undefined;

  async function press() {
    const outcome = await share({ title: m["app.name"], url: new URL(href, location.origin).href });
    if (outcome !== "copied" && outcome !== "failed") return;
    said = m[outcome === "copied" ? "share.copied" : "share.failed"];
    clearTimeout(timer);
    timer = setTimeout(() => (said = ""), 2500);
  }
</script>

<button class="button" onclick={() => void press()}>{said || label}</button>
<span class="unseen" role="status">{said}</span>
