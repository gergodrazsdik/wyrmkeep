// SPDX-License-Identifier: GPL-3.0-or-later
// A portal: rings of light streaks that turn at different speeds round a shaft that falls away into the dark.

import { context, offscreen, seeded } from "./noise";
import { blurred, pick, TURN } from "./sprites";

const SIZE = 320;
const HALF = SIZE / 2;

interface Ring {
  picture: HTMLCanvasElement;
  speed: number;
}

interface Pictures {
  heart: HTMLCanvasElement;
  lip: HTMLCanvasElement;
  pit: HTMLCanvasElement;
  outer: Ring;
  middle: Ring;
  inner: Ring;
}

interface Streak {
  radius: number;
  start: number;
  /** How far round it goes, and how far in it falls. */
  sweep: number;
  fall: number;
  flat: number;
  tilt: number;
  width: number;
  alpha: number;
  colour: string;
}

function centred(): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = offscreen(SIZE);
  const g = context(canvas);
  g.translate(HALF, HALF);
  return [canvas, g];
}

function drawStreak(g: CanvasRenderingContext2D, streak: Streak): void {
  const pieces = 44;
  const at = (t: number): [number, number] => {
    const r = streak.radius * (1 - streak.fall * t);
    const angle = streak.start + streak.sweep * t - streak.tilt;
    const x = Math.cos(angle) * r;
    const y = Math.sin(angle) * r * streak.flat;
    const c = Math.cos(streak.tilt);
    const s = Math.sin(streak.tilt);
    return [x * c - y * s, x * s + y * c];
  };
  g.strokeStyle = streak.colour;
  for (let i = 0; i < pieces; i++) {
    const t = i / pieces;
    const body = Math.sin((t + 0.01) * Math.PI);
    g.globalAlpha = streak.alpha * body ** 1.6;
    g.lineWidth = streak.width * (0.25 + body * 0.9);
    g.beginPath();
    g.moveTo(...at(t));
    g.lineTo(...at(t + 1.25 / pieces));
    g.stroke();
  }
}

/** Streaks between two radii: broad blurred ribbons with sharp threads over them. */
function ring(
  seed: number,
  [near, far]: readonly [number, number],
  colours: readonly string[],
  ribbons: number,
  threads: number,
  bright?: number,
): HTMLCanvasElement {
  const random = seeded(seed);
  const [canvas, g] = centred();
  g.globalCompositeOperation = "lighter";
  const soft = (radius: number, draw: (h: CanvasRenderingContext2D) => void) => {
    const [layer, h] = centred();
    h.globalCompositeOperation = "lighter";
    draw(h);
    g.globalAlpha = 1;
    g.drawImage(blurred(layer, radius), -HALF, -HALF);
  };
  const colour = () => pick(colours, Math.floor(random() * colours.length));
  const radius = () => (near + (far - near) * random()) * HALF;
  soft(5, (h) => {
    for (let i = 0; i < ribbons; i++) {
      drawStreak(h, {
        radius: radius(),
        start: random() * TURN,
        sweep: 1.3 + random() * 2.2,
        fall: 0.1 + random() * 0.4,
        flat: 0.84 + random() * 0.16,
        tilt: random() * 3,
        width: 9 + random() * 15,
        alpha: 0.5,
        colour: colour(),
      });
    }
  });
  for (let i = 0; i < threads; i++) {
    drawStreak(g, {
      radius: radius(),
      start: random() * TURN,
      sweep: 1 + random() * 2.8,
      fall: 0.05 + random() * 0.5,
      flat: 0.8 + random() * 0.2,
      tilt: random() * 3,
      width: 0.7 + random() ** 3 * 3.4,
      alpha: 0.35 + random() * 0.5,
      colour: colour(),
    });
  }
  if (bright !== undefined) {
    const arc = { fall: 0.05, flat: 0.96, tilt: 0 };
    soft(4, (h) => {
      drawStreak(h, {
        ...arc,
        radius: bright * HALF,
        start: 0.7,
        sweep: 2.5,
        width: 17,
        alpha: 0.75,
        colour: "#ff9bf0",
      });
      drawStreak(h, { ...arc, radius: bright * HALF, start: 0.9, sweep: 2, width: 9, alpha: 0.95, colour: "#ffffff" });
    });
    for (let i = 0; i < 5; i++) {
      drawStreak(g, {
        ...arc,
        radius: bright * HALF * (0.95 + i * 0.026),
        start: 0.6 + i * 0.1,
        sweep: 2.2,
        width: 1.6,
        alpha: 0.9,
        colour: "#ffffff",
      });
    }
  }
  return canvas;
}

function disc(stops: readonly (readonly [number, string])[]): HTMLCanvasElement {
  const [canvas, g] = centred();
  const shade = g.createRadialGradient(0, 0, 0, 0, 0, HALF);
  for (const [at, colour] of stops) shade.addColorStop(at, colour);
  g.fillStyle = shade;
  g.fillRect(-HALF, -HALF, SIZE, SIZE);
  return canvas;
}

function lip(): HTMLCanvasElement {
  const [canvas, g] = centred();
  g.fillStyle = "rgba(2,0,14,.92)";
  g.beginPath();
  g.arc(0, 0, SIZE * 0.27, 0, TURN);
  g.arc(SIZE * 0.035, SIZE * 0.055, SIZE * 0.2, 0, TURN, true);
  g.fill();
  return blurred(canvas, 9);
}

let made: Pictures | undefined;

const pictures = (): Pictures =>
  (made ??= {
    heart: disc([
      [0, "rgba(1,0,6,1)"],
      [0.16, "rgba(3,1,16,1)"],
      [0.36, "rgba(12,5,48,1)"],
      [0.62, "rgba(38,14,112,.98)"],
      [0.82, "rgba(48,16,120,.86)"],
      [0.92, "rgba(40,12,100,.4)"],
      [1, "rgba(30,8,80,0)"],
    ]),
    pit: disc([
      [0, "rgba(1,0,8,1)"],
      [0.4, "rgba(1,0,8,.96)"],
      [0.7, "rgba(1,0,8,.5)"],
      [1, "rgba(1,0,8,0)"],
    ]),
    lip: lip(),
    outer: {
      picture: ring(3, [0.7, 0.93], ["#7a3cff", "#a93cff", "#3a55ff", "#d25cff", "#2f9dff"], 9, 26),
      speed: 0.4,
    },
    middle: {
      picture: ring(8, [0.5, 0.76], ["#ff5fe6", "#b04dff", "#38b8ff", "#5a6bff", "#ff8fdf"], 7, 20, 0.62),
      speed: 0.85,
    },
    inner: { picture: ring(15, [0.26, 0.52], ["#2fc6ff", "#3f6bff", "#7b4cff", "#8ff4ff"], 4, 13), speed: 1.5 },
  });

/** Draws a portal around a point. `side` is its square's. */
export function drawPortal(g: CanvasRenderingContext2D, x: number, y: number, side: number, time: number): void {
  const { heart, lip, pit, outer, middle, inner } = pictures();
  const size = side * 1.04;
  const centred = (picture: HTMLCanvasElement, width: number) => {
    g.drawImage(picture, -width / 2, -width / 2, width, width);
  };
  g.save();
  g.translate(x, y);
  centred(heart, size);

  // The shaft: rings that shrink as they fall away, drifting to one side.
  const drift = side * 0.055;
  const [leanX, leanY] = [Math.cos(time * 0.35), Math.sin(time * 0.35)];
  g.globalCompositeOperation = "lighter";
  for (let i = 0; i < 6; i++) {
    const u = (i / 6 + time * 0.055) % 1;
    const depth = (1 - u) ** 1.7;
    g.save();
    g.translate(drift * (1 - depth) * leanX, drift * (1 - depth) * leanY);
    g.rotate(time * 0.5 + u * 5 + i * 1.9);
    g.globalAlpha = Math.min(1, u * 5) * depth ** 0.55 * 0.8;
    centred((i % 2 ? inner : middle).picture, size * (0.1 + 0.62 * depth) * 1.3);
    g.restore();
  }
  g.globalCompositeOperation = "source-over";
  g.globalAlpha = 1;
  g.save();
  g.translate(drift * 0.9 * leanX, drift * 0.9 * leanY);
  centred(pit, size * 0.34);
  g.restore();
  centred(lip, size);

  g.globalCompositeOperation = "lighter";
  for (const [i, { picture, speed }] of [outer, middle].entries()) {
    g.save();
    g.rotate(time * speed + i * 2);
    g.scale(1, 0.955);
    centred(picture, size * (1 + 0.025 * Math.sin(time * 1.3 + i * 2)));
    g.restore();
  }
  // Glints that spiral in.
  g.globalAlpha = 0.9;
  for (let i = 0; i < 9; i++) {
    const u = (i * 0.381 + time * 0.07 * (1 + (i % 3) * 0.4)) % 1;
    const angle = i * 2.4 + time * (0.7 + (i % 4) * 0.2) + u * 3;
    const r = side * (0.47 - u * 0.36);
    const glint = side * 0.11 * Math.sin(u * Math.PI) * (0.6 + 0.4 * Math.sin(time * 5 + i));
    g.fillStyle = i % 2 ? "#ffd6ff" : "#c9f4ff";
    g.beginPath();
    for (let point = 0; point < 8; point++) {
      const reach = glint * (point % 2 ? 0.09 : 0.5);
      const turn = (point * Math.PI) / 4;
      g.lineTo(Math.cos(angle) * r + Math.cos(turn) * reach, Math.sin(angle) * r + Math.sin(turn) * reach);
    }
    g.fill();
  }
  g.restore();
}
