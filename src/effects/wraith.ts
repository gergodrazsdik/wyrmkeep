// SPDX-License-Identifier: GPL-3.0-or-later
// The crowned wraith that shows itself in the haunted chamber once the puzzle is solved.

import { sprites } from "./sprites";

/** Draws it around a point, `width` across. Its lower half sways most. `presence` runs from 0 to 1. */
export function drawWraith(
  g: CanvasRenderingContext2D,
  picture: HTMLImageElement,
  [x, y]: readonly [number, number],
  [side, width, ratio]: readonly [number, number, number],
  presence: number,
  time: number,
): void {
  if (!picture.complete || presence < 0.01) return;
  const slices = 34;
  const whole = (value: number) => Math.round(value * ratio) / ratio;
  g.save();
  g.globalAlpha = presence * (0.96 + 0.04 * Math.sin(time * 1.9));
  g.translate(x + Math.sin(time * 0.7) * side * 0.03, y - width / 2 + Math.sin(time * 1.1) * side * 0.035);
  for (let i = 0; i < slices; i++) {
    const u = i / slices;
    const sway = Math.sin(time * 2.1 - u * 6.5) * side * 0.085 * u * u + Math.sin(time * 5 - u * 15) * side * 0.012 * u;
    const top = whole(u * width);
    const height = picture.naturalHeight / slices;
    g.drawImage(
      picture,
      0,
      i * height,
      picture.naturalWidth,
      height,
      sway - width / 2,
      top,
      width,
      whole(((i + 1) / slices) * width) - top,
    );
  }
  // Its eyes.
  g.globalCompositeOperation = "lighter";
  g.globalAlpha = presence * 0.6;
  const eye = width * (0.13 + 0.04 * Math.sin(time * 2.3) + 0.02 * Math.sin(time * 13));
  for (const way of [-1, 1]) {
    g.drawImage(sprites().glow, width * (-0.03 + way * 0.044) - eye / 2, width * 0.26 - eye / 2, eye, eye);
  }
  g.restore();
}
