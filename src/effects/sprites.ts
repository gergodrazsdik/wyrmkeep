// SPDX-License-Identifier: GPL-3.0-or-later
// The small pictures that fire, smoke, fog and light are made of. Drawn once, when first needed.

import { context, noise, offscreen } from "./noise";

export const TURN = Math.PI * 2;
export const clamp = (x: number, low = 0, high = 1): number => Math.max(low, Math.min(high, x));
/** Fast at first, then slowing down. */
export const ease = (t: number): number => 1 - (1 - t) ** 3;
export const between = (low: number, high: number): number => low + Math.random() * (high - low);

const PUFF = 96;

/** Four ragged balls of vapour in one colour. */
export type Puffs = readonly HTMLCanvasElement[];

export interface Sprites {
  /** From white hot to dark red. */
  fire: readonly Puffs[];
  dark: Puffs;
  ash: Puffs;
  pale: Puffs;
  fog: Puffs;
  fogLit: Puffs;
  glow: HTMLCanvasElement;
}

function vapour(seed: number): HTMLCanvasElement {
  const canvas = offscreen(PUFF);
  const g = context(canvas);
  const image = g.createImageData(PUFF, PUFF);
  noise(PUFF, 4, seed * 77).forEach((value, i) => {
    const x = ((i % PUFF) / PUFF) * 2 - 1;
    const y = (Math.floor(i / PUFF) / PUFF) * 2 - 1;
    const r = Math.hypot(x, y);
    image.data[i * 4 + 3] = clamp((1 - r) * 1.5) * clamp((value - 0.26 - r * 0.16) * 2.6) * 255;
  });
  g.putImageData(image, 0, 0);
  return canvas;
}

function tinted(shapes: Puffs, colour: string): Puffs {
  return shapes.map((shape) => {
    const canvas = offscreen(PUFF);
    const g = context(canvas);
    g.drawImage(shape, 0, 0);
    g.globalCompositeOperation = "source-in";
    g.fillStyle = colour;
    g.fillRect(0, 0, PUFF, PUFF);
    return canvas;
  });
}

function glow(): HTMLCanvasElement {
  const canvas = offscreen(64);
  const g = context(canvas);
  const light = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  light.addColorStop(0, "rgba(255,240,190,1)");
  light.addColorStop(0.2, "rgba(255,180,70,.75)");
  light.addColorStop(0.5, "rgba(255,100,20,.22)");
  light.addColorStop(1, "rgba(255,60,0,0)");
  g.fillStyle = light;
  g.fillRect(0, 0, 64, 64);
  return canvas;
}

let made: Sprites | undefined;

export function sprites(): Sprites {
  if (made) return made;
  const shapes = [1, 2, 3, 4].map(vapour);
  made = {
    fire: ["#fff3b8", "#ffcf4a", "#ff9620", "#f25512", "#b8260e", "#54160f"].map((colour) => tinted(shapes, colour)),
    dark: tinted(shapes, "#24152d"),
    ash: tinted(shapes, "#6b5c78"),
    pale: tinted(shapes, "#d9d2e6"),
    fog: tinted(shapes, "#c6cbdc"),
    fogLit: tinted(shapes, "#eef0fa"),
    glow: glow(),
  };
  return made;
}

/** One of a list, counting round. */
export function pick<T>(list: readonly T[], i: number): T {
  const found = list[((i % list.length) + list.length) % list.length];
  if (found === undefined) throw new Error("nothing to pick from");
  return found;
}

/**
 * A blurred copy. Made by shrinking the picture and stretching it again, because Safari has no
 * filters on a canvas.
 */
export function blurred(source: HTMLCanvasElement, radius: number): HTMLCanvasElement {
  const { width, height } = source;
  const steps = Math.max(0, Math.round(Math.log2(Math.max(1, radius))));
  const resized = (from: HTMLCanvasElement, w: number, h: number) => {
    const canvas = offscreen(w, h);
    const g = context(canvas);
    g.imageSmoothingQuality = "high";
    g.drawImage(from, 0, 0, canvas.width, canvas.height);
    return canvas;
  };
  let canvas = source;
  for (let i = 1; i <= steps; i++) canvas = resized(canvas, width / 2 ** i, height / 2 ** i);
  for (let i = steps - 1; i >= 0; i--) canvas = resized(canvas, width / 2 ** i, height / 2 ** i);
  return canvas;
}
