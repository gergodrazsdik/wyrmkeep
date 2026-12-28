// SPDX-License-Identifier: GPL-3.0-or-later
// The dragon on a square: a dark casting with a lit edge and a furnace inside.

import { SILHOUETTES } from "../assets/silhouettes";
import { context, grain, offscreen } from "./noise";
import { blurred, clamp, TURN } from "./sprites";

export interface Casting {
  /** At rest. */
  cool: HTMLCanvasElement;
  /** With the fire lit inside. */
  hot: HTMLCanvasElement;
  shadow: HTMLCanvasElement;
  /** The dark pool under its feet. */
  pool: HTMLCanvasElement;
  /** The pictures' width in CSS pixels. They reach past the silhouette, for the glow. */
  size: number;
}

let scales: HTMLCanvasElement | undefined;

/** Makes the dragon's pictures for a silhouette `width` CSS pixels wide. */
export function cast(width: number, ratio: number): Casting {
  const body = new Path2D(SILHOUETTES.dragon);
  const inner = Math.round(width * ratio);
  const pad = Math.round(inner * 0.2);
  const full = inner + pad * 2;
  const k = inner / 512;
  scales ??= grain(256, 8, 5, 2.2);
  const texture = scales;

  const stamp = (style: string | CanvasGradient, dx = 0, dy = 0, grow = 0) => {
    const canvas = offscreen(full);
    const g = context(canvas);
    g.setTransform(k, 0, 0, k, pad + dx, pad + dy);
    g.fillStyle = g.strokeStyle = style;
    g.fill(body);
    if (grow) {
      g.lineWidth = grow;
      g.lineJoin = "round";
      g.stroke(body);
    }
    return canvas;
  };

  const picture = (hot: boolean) => {
    const canvas = offscreen(full);
    const g = context(canvas);
    const aura = stamp(hot ? "#ffb040" : "#ffeccb", 0, 0, 30);
    for (const [radius, alpha] of [
      [0.085, 0.75],
      [0.05, 0.7],
      [0.022, 0.8],
    ] as const) {
      g.globalAlpha = alpha;
      g.drawImage(blurred(aura, inner * radius), 0, 0);
    }
    g.globalAlpha = 1;
    // The lit edge, then the dark metal on it.
    g.drawImage(stamp(hot ? "#ffdf90" : "#f3d9b0", -inner * 0.012, -inner * 0.02, 5), 0, 0);
    const metal = g.createLinearGradient(60, 0, 420, 512);
    metal.addColorStop(0, "#43233f");
    metal.addColorStop(0.4, "#1d0d22");
    metal.addColorStop(1, "#0c0510");
    g.drawImage(stamp(metal, inner * 0.004, inner * 0.008), 0, 0);

    const skin = stamp("#000");
    const s = context(skin);
    const pattern = s.createPattern(texture, "repeat");
    if (pattern) {
      pattern.setTransform(new DOMMatrix().scale(1.6));
      s.globalCompositeOperation = "source-in";
      s.fillStyle = pattern;
      s.fillRect(-60, -60, 640, 640);
      g.globalCompositeOperation = "overlay";
      g.globalAlpha = 0.5;
      g.drawImage(skin, 0, 0);
      g.globalAlpha = 1;
    }

    g.setTransform(k, 0, 0, k, pad, pad);
    g.globalCompositeOperation = "source-atop";
    const furnace = g.createRadialGradient(285, 240, 0, 285, 240, hot ? 215 : 115);
    furnace.addColorStop(0, hot ? "rgba(255,205,90,1)" : "rgba(255,120,40,.8)");
    furnace.addColorStop(0.45, hot ? "rgba(255,95,15,.85)" : "rgba(200,40,20,.35)");
    furnace.addColorStop(1, "rgba(120,10,10,0)");
    g.fillStyle = furnace;
    g.fillRect(-60, -60, 640, 640);
    g.globalCompositeOperation = "source-over";
    g.fillStyle = hot ? "#fffbe0" : "#ffd24a";
    g.beginPath();
    g.ellipse(319, 72, 17, 10, 0.35, 0, TURN);
    g.fill();
    g.fillStyle = "#180810";
    g.beginPath();
    g.ellipse(321, 72, 4, 9, 0, 0, TURN);
    g.fill();
    return canvas;
  };

  const shadow = offscreen(full);
  const s = context(shadow);
  s.globalAlpha = 0.75;
  s.drawImage(blurred(stamp("#12041c"), inner * 0.055), 0, 0);

  const pool = offscreen(full, full / 2);
  const p = context(pool);
  const dark = p.createRadialGradient(full / 2, full / 2, 0, full / 2, full / 2, full / 2);
  dark.addColorStop(0, "rgba(18,4,28,.62)");
  dark.addColorStop(0.45, "rgba(18,4,28,.3)");
  dark.addColorStop(1, "rgba(18,4,28,0)");
  p.scale(1, 0.5);
  p.fillStyle = dark;
  p.fillRect(0, 0, full, full);

  return { cool: picture(false), hot: picture(true), shadow, pool, size: (width * full) / inner };
}

export interface Stance {
  x: number;
  y: number;
  size: number;
  /** Faces left. */
  flipped: boolean;
  /** Where the wings are in their beat, in radians, and how far they move, from 0 to 1. */
  beat: number;
  reach: number;
  alpha: number;
}

/** Draws one of the pictures. The wings beat by bending the picture's columns, the outer ones most. */
export function drawDragon(
  g: CanvasRenderingContext2D,
  picture: HTMLCanvasElement,
  { x, y, size, flipped, beat, reach, alpha }: Stance,
  ratio: number,
): void {
  if (alpha <= 0) return;
  const whole = (value: number) => Math.round(value * ratio) / ratio;
  const beating = reach >= 0.02;
  g.save();
  g.globalAlpha *= alpha;
  g.translate(beating ? whole(x) : x, y);
  if (flipped) g.scale(-1, 1);
  if (!beating) {
    g.drawImage(picture, -size / 2, -size / 2, size, size);
  } else {
    const columns = 44;
    const slice = picture.width / columns;
    const lift = Math.sin(beat) * reach;
    const fold = (1 - Math.cos(beat)) * 0.5 * reach;
    /** 0 at the body, 1 at the wings' tips. */
    const outer = (u: number) => clamp((Math.abs(u) - 0.24) / 0.76);
    const edge = (i: number) => {
      const u = (i / columns) * 2 - 1;
      return whole((u * (1 - fold * 0.3 * outer(u)) * size) / 2);
    };
    for (let i = 0; i < columns; i++) {
      // Whole pixels, so the columns neither overlap nor leave gaps.
      const left = edge(i);
      const right = edge(i + 1);
      const rise = lift * outer(((i + 0.5) / columns) * 2 - 1) ** 1.25 * size * 0.3;
      if (right > left) {
        g.drawImage(picture, i * slice, 0, slice, picture.height, left, -size / 2 - rise, right - left, size);
      }
    }
  }
  g.restore();
}
