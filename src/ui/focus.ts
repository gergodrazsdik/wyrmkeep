// SPDX-License-Identifier: GPL-3.0-or-later
// Each screen has one level-one heading. The tab is named after it, and after a navigation it takes the
// focus, so a screen reader says where the player is and Tab starts from the top.

import { tick } from "svelte";
import type { Catalogue } from "../i18n/messages";

export async function nameTab(m: Catalogue): Promise<HTMLElement | null> {
  await tick();
  const heading = document.querySelector("h1");
  const name = heading?.textContent.trim();
  document.title = name && name !== m["app.name"] ? `${name} · ${m["app.name"]}` : m["app.title"];
  return heading;
}

export async function focusView(m: Catalogue): Promise<void> {
  const heading = await nameTab(m);
  if (!heading) return;
  heading.tabIndex = -1;
  heading.focus({ preventScroll: true });
}
