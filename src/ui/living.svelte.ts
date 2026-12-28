// SPDX-License-Identifier: GPL-3.0-or-later
// What brings the keep to life, loaded once a screen is up. Until then, and if it can't be loaded,
// still pictures stand in.

import type { BoardEffects } from "../effects/board";
import type { KeepEffects } from "../effects/keep";

class Living {
  /** Paints the sky and the ivy. */
  keep = $state.raw<typeof KeepEffects>();
  /** Fire, smoke and moving dragons on the board. */
  board = $state.raw<typeof BoardEffects>();

  loadKeep(): void {
    if (this.keep) return;
    import("../effects/keep").then(
      (loaded) => (this.keep = loaded.KeepEffects),
      () => undefined,
    );
  }

  loadBoard(): void {
    if (this.board) return;
    import("../effects/board").then(
      (loaded) => (this.board = loaded.BoardEffects),
      () => undefined,
    );
  }
}

export const living = new Living();
