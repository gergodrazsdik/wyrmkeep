// SPDX-License-Identifier: GPL-3.0-or-later
// A twist's emblem on a big wax seal: it pops up when a game starts, stays a moment, and spins away.

import { context, offscreen } from "./noise";
import { clamp, ease, TURN } from "./sprites";

/** A picture on a 100 × 100 grid, once scaled. */
export interface Emblem {
  path: string;
  scale: number;
  /** Drawn as a line, not filled. */
  line?: boolean;
}

/** Seconds it takes to pop up, stays, and takes to spin away. */
const ENTER = 0.42;
const STAY = 1.5;
const LEAVE = 0.6;
/** It leaves from this age on, and is gone at this one. */
export const LEAVING = ENTER + STAY;
export const GONE = LEAVING + LEAVE;
/** How often it turns over while it leaves. */
const TURNS = 1.5;

/** The seal's two sides: `size` CSS pixels across, with room for the shadow around it. */
export interface Seal {
  front: HTMLCanvasElement;
  back: HTMLCanvasElement;
  size: number;
}
const ROOM = 1.25;

export function castSeal({ path, scale, line }: Emblem, size: number, ratio: number): Seal {
  const side = (stamped: boolean) => {
    const canvas = offscreen(Math.ceil(size * ROOM * ratio));
    const g = context(canvas);
    // The seal is 100 across from here on, with its middle at 0.
    const unit = (size * ratio) / 100;
    g.setTransform(unit, 0, 0, unit, canvas.width / 2, canvas.height / 2);
    const disc = (radius: number, fill: CanvasGradient) => {
      g.fillStyle = fill;
      g.beginPath();
      g.arc(0, 0, radius, 0, TURN);
      g.fill();
    };
    const gold = g.createLinearGradient(-35, -50, 35, 50);
    for (const [at, colour] of [
      [0, "#ffe9a8"],
      [0.38, "#b9812f"],
      [0.62, "#5f3a17"],
      [1, "#d9a951"],
    ] as const) {
      gold.addColorStop(at, colour);
    }
    // Shadows are measured in canvas pixels.
    g.shadowColor = "#0009";
    g.shadowBlur = 7 * unit;
    g.shadowOffsetY = 3 * unit;
    disc(50, gold);
    g.shadowColor = "#0000";
    const wax = g.createRadialGradient(-14, -22, 0, 0, 0, 56);
    wax.addColorStop(0, "#7a4596");
    wax.addColorStop(0.5, "#45215c");
    wax.addColorStop(1, "#22102f");
    disc(46, wax);
    g.strokeStyle = "#d9a95188";
    g.lineWidth = 1.2;
    g.beginPath();
    g.arc(0, 0, 40, 0, TURN);
    g.stroke();
    if (stamped) {
      const picture = new Path2D();
      picture.addPath(new Path2D(path), new DOMMatrix([0.56 * scale, 0, 0, 0.56 * scale, -28, -28]));
      g.shadowColor = "#0009";
      g.shadowBlur = 2 * unit;
      g.shadowOffsetY = 1.5 * unit;
      g.fillStyle = g.strokeStyle = "#f6d68f";
      g.lineWidth = 4.5;
      if (line) g.stroke(picture);
      else g.fill(picture);
    }
    return canvas;
  };
  return { front: side(true), back: side(false), size };
}

/** Past its full size, then back to it. */
const pop = (t: number) => 1 + 2.7 * (t - 1) ** 3 + 1.7 * (t - 1) ** 2;

/** How it stands at an age: its size, how wide it looks as it turns (below 0 shows its back), and how clear it is. */
export function stance(age: number): { scale: number; width: number; alpha: number } {
  if (age < LEAVING) {
    const t = clamp(age / ENTER);
    return { scale: pop(t), width: 1, alpha: clamp(t * 4) };
  }
  const t = clamp((age - LEAVING) / LEAVE);
  return { scale: 1 - 0.65 * t * t, width: Math.cos(t * t * TURNS * TURN), alpha: 1 - ease(clamp((t - 0.6) / 0.4)) };
}

export function drawSeal(g: CanvasRenderingContext2D, seal: Seal, x: number, y: number, age: number): void {
  const { scale, width, alpha } = stance(age);
  const tall = seal.size * ROOM * scale;
  const wide = tall * Math.abs(width);
  g.globalAlpha = alpha;
  g.drawImage(width < 0 ? seal.back : seal.front, x - wide / 2, y - tall / 2, wide, tall);
  g.globalAlpha = 1;
}
