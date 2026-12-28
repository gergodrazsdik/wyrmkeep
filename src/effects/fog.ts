// SPDX-License-Identifier: GPL-3.0-or-later
// Fog that creeps over the squares whose chamber it hides.

import { context, offscreen } from "./noise";
import { blurred, pick, sprites } from "./sprites";

export class Fog {
  #cells: readonly number[];
  #size: number;
  #bank: HTMLCanvasElement | undefined;

  constructor(cells: readonly number[], size: number) {
    this.#cells = cells;
    this.#size = size;
  }

  /** Its solid heart: soft at the edges, but the walls beside it stay hidden. */
  resize(side: number, ratio: number): void {
    if (this.#cells.length === 0) return;
    const spill = 0.15;
    const s = side * ratio;
    const bank = offscreen(s * this.#size);
    const g = context(bank);
    g.fillStyle = "#8b90a8";
    g.beginPath();
    for (const cell of this.#cells) {
      const x = cell % this.#size;
      const y = Math.floor(cell / this.#size);
      g.rect((x - spill) * s, (y - spill) * s, s * (1 + spill * 2), s * (1 + spill * 2));
    }
    g.fill();
    this.#bank = blurred(bank, s * 0.06);
  }

  /** `strength` 1 hides the squares; as it falls to 0 the fog rises and thins. */
  draw(g: CanvasRenderingContext2D, side: number, strength: number, time: number): void {
    if (!this.#bank || strength < 0.004) return;
    const { fog, fogLit } = sprites();
    const width = side * this.#size;
    const lifted = 1 - strength;
    g.save();
    g.globalAlpha = strength;
    g.drawImage(this.#bank, 0, 0, width, width);
    for (const pass of [0, 1, 2]) {
      for (const cell of this.#cells) {
        const own = cell * 2.4 + pass * 2.1;
        const x = ((cell % this.#size) + 0.5) * side;
        const y = (Math.floor(cell / this.#size) + 0.5) * side;
        const size = side * (1.75 + 0.25 * Math.sin(time * 0.3 + own)) * (1 + lifted * 0.8);
        g.save();
        g.globalAlpha = strength * (pass === 2 ? 0.7 : 0.85);
        g.translate(
          x + Math.sin(time * 0.27 + own) * side * 0.2,
          y + Math.cos(time * 0.21 + own * 1.7) * side * 0.17 - lifted * side,
        );
        g.rotate(Math.sin(time * 0.09 + own) * 1.4 + own);
        g.drawImage(pick(pass === 2 ? fogLit : fog, cell + pass), -size / 2, -size / 2, size, size);
        g.restore();
      }
    }
    // The squares still show.
    g.strokeStyle = "rgba(40,36,60,.34)";
    g.lineWidth = 1;
    g.setLineDash([3, 4]);
    for (const cell of this.#cells) {
      g.strokeRect((cell % this.#size) * side + 0.5, Math.floor(cell / this.#size) * side + 0.5, side, side);
    }
    g.restore();
  }
}
