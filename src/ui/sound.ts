// SPDX-License-Identifier: GPL-3.0-or-later
// The page's one sound player: the night goes on while the screens change.

import { Player } from "../audio/player";
import { prefs } from "./prefs.svelte";

export const player = new Player(prefs.volumes);
