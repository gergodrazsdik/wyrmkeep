// SPDX-License-Identifier: GPL-3.0-or-later
// The light a lantern throws along its line of squares, with dust in it.

import { sprites, TURN } from "./sprites";

export interface Beam {
  /** The lantern's middle, and the light's direction with its length. */
  x: number;
  y: number;
  dx: number;
  dy: number;
}

/** `own` sets one lantern's flicker apart from another's. */
export function drawBeam(g: CanvasRenderingContext2D, beam: Beam, side: number, time: number, own: number): void {
  const { x, y, dx, dy } = beam;
  const length = Math.hypot(dx, dy) || 1;
  const ux = dx / length;
  const uy = dy / length;
  const flicker =
    0.8 + 0.1 * Math.sin(time * 9 + own * 2) * Math.sin(time * 5.3 + own) + 0.06 * Math.sin(time * 1.3 + own);

  g.save();
  // Seven cones in one another, so the light has no hard edge.
  g.globalAlpha = flicker;
  for (let j = 0; j < 7; j++) {
    const outer = 1 - j / 7;
    const near = side * (0.03 + 0.11 * outer);
    const far = side * (0.06 + 0.43 * outer);
    const light = g.createLinearGradient(x, y, x + dx, y + dy);
    for (const [at, alpha] of [
      [0, 0.3],
      [0.3, 0.17],
      [0.8, 0.09],
      [1, 0.03],
    ] as const) {
      light.addColorStop(at, `rgba(255,${214 + j * 4},${104 + j * 14},${alpha})`);
    }
    g.fillStyle = light;
    g.beginPath();
    g.moveTo(x - uy * near, y + ux * near);
    g.lineTo(x + dx - uy * far, y + dy + ux * far);
    g.lineTo(x + dx + uy * far, y + dy - ux * far);
    g.lineTo(x + uy * near, y - ux * near);
    g.fill();
  }

  g.globalCompositeOperation = "lighter";
  g.globalAlpha = 0.55 * flicker;
  const halo = side * (1.5 + 0.12 * Math.sin(time * 11 + own));
  g.drawImage(sprites().glow, x - halo / 2, y - halo / 2, halo, halo);

  g.fillStyle = "#fff6d0";
  const motes = Math.round((length / side) * 4);
  for (let k = 0; k < motes; k++) {
    const t = (k * 0.618 + time * 0.035 * (1 + (k % 3))) % 1;
    const aside = Math.sin(k * 12.9 + time * 0.5) * (0.1 + t * 0.3) * side;
    g.globalAlpha = 0.75 * (0.5 + 0.5 * Math.sin(time * 2 + k * 2.1));
    g.beginPath();
    g.arc(x + dx * t - uy * aside, y + dy * t + ux * aside, side * 0.012 * (1 + (k % 3)), 0, TURN);
    g.fill();
  }
  g.restore();
}
