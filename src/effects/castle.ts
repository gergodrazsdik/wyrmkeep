// SPDX-License-Identifier: GPL-3.0-or-later
// Castles against the night sky. A layer is cut as one dark silhouette, then lit along the moon's side.

import { context, offscreen, seeded } from "./noise";

/** Where a castle's ground is. Everything stands on it, so nothing floats. */
const GROUND = 170;

/** A lit window: its middle and its size. */
export type Window = readonly [number, number, number];

interface TowerOptions {
  /** A turret ends here and tapers off, instead of standing on the ground. */
  base?: number;
  /** The roof's height. Without one the tower has battlements. */
  roof?: number;
  flag?: boolean;
  /** Turrets on its sides: which side, how far down, and their width as a share of the tower's. */
  turrets?: readonly (readonly [side: -1 | 1, down: number, share: number])[];
}

type Points = readonly (readonly [number, number])[];

/** The parts a castle is built of, in the arch's units. */
export class Mason {
  readonly windows: Window[] = [];
  readonly torches: (readonly [number, number])[] = [];
  #g: CanvasRenderingContext2D;
  #lit: () => boolean;

  constructor(g: CanvasRenderingContext2D, lit: () => boolean) {
    this.#g = g;
    this.#lit = lit;
  }

  #window(x: number, y: number, size = 1): void {
    if (this.#lit()) this.windows.push([x, y, size]);
  }

  #shape(points: Points): void {
    const g = this.#g;
    g.beginPath();
    for (const [x, y] of points) g.lineTo(x, y);
    g.closePath();
    g.fill();
  }

  #line(x0: number, y0: number, x1: number, y1: number, width: number): void {
    const g = this.#g;
    g.lineWidth = width;
    g.beginPath();
    g.moveTo(x0, y0);
    g.lineTo(x1, y1);
    g.stroke();
  }

  #cone(x: number, y: number, width: number, height: number): void {
    const g = this.#g;
    g.beginPath();
    g.moveTo(x - width * 0.68, y + 0.8);
    g.lineTo(x - width * 0.6, y - 1);
    g.quadraticCurveTo(x - width * 0.16, y - height * 0.5, x - 0.3, y - height);
    g.lineTo(x + 0.3, y - height);
    g.quadraticCurveTo(x + width * 0.16, y - height * 0.5, x + width * 0.6, y - 1);
    g.lineTo(x + width * 0.68, y + 0.8);
    g.closePath();
    g.fill();
    this.#line(x, y - height, x, y - height - 4, 0.55);
  }

  #battlements(x0: number, x1: number, y: number, size = 2.4): void {
    const count = Math.max(2, Math.round((x1 - x0) / (size * 1.8)));
    const step = (x1 - x0) / (count * 2 - 1);
    for (let i = 0; i < count; i++) this.#g.fillRect(x0 + i * step * 2, y - size, step, size + 0.5);
  }

  tower(x: number, width: number, y: number, { base, roof = 0, flag, turrets = [] }: TowerOptions = {}): void {
    const g = this.#g;
    const w = width;
    const foot = base ?? GROUND;
    this.#shape([
      [x - w * 0.5, y],
      [x + w * 0.5, y],
      [x + w * 0.56, foot],
      [x - w * 0.56, foot],
    ]);
    // The wider top.
    this.#shape([
      [x - w * 0.64, y - 1.5],
      [x + w * 0.64, y - 1.5],
      [x + w * 0.64, y + w * 0.14],
      [x + w * 0.48, y + w * 0.5],
      [x - w * 0.48, y + w * 0.5],
      [x - w * 0.64, y + w * 0.14],
    ]);
    if (base !== undefined) {
      this.#shape([
        [x - w * 0.56, foot - 0.2],
        [x + w * 0.56, foot - 0.2],
        [x, foot + w * 1.3],
      ]);
    }
    if (roof) {
      this.#cone(x, y - 1.5, w, roof);
      if (roof > 24) for (const side of [-1, 1]) this.#cone(x + side * w * 0.34, y - roof * 0.16, w * 0.2, w * 0.7);
    } else {
      this.#battlements(x - w * 0.64, x + w * 0.64, y - 1.3, Math.max(1.8, w * 0.2));
    }
    if (flag) {
      const top = y - roof - 9;
      this.#line(x, y, x, top, 0.6);
      this.#shape([
        [x, top],
        [x + 7, top + 1.6],
        [x, top + 4],
      ]);
    }
    g.lineWidth = 0.5;
    for (let k = y + w * 1.2; k < foot - 3; k += w * 1.5) g.strokeRect(x - w * 0.55, k, w * 1.1, 0.2);
    const wide = w > 13;
    for (let k = y + w * 0.72; k < foot - 5; k += Math.max(7, w * 0.72)) {
      for (const aside of wide ? [-0.24, 0.24] : [0]) this.#window(x + aside * w, k, wide ? 1.1 : 0.85);
    }
    for (const [side, down, share] of turrets) {
      const size = w * share;
      this.tower(x + side * w * 0.62, size, y + down, { base: y + down + size * 2.6, roof: size * 2.4 });
    }
  }

  /** A long hall with buttresses and tall windows. */
  hall(x0: number, x1: number, y: number, rise: number, step = 8): void {
    this.#shape([
      [x0, y],
      [x0 + rise * 0.45, y - rise],
      [x1 - rise * 0.45, y - rise],
      [x1, y],
      [x1, GROUND],
      [x0, GROUND],
    ]);
    for (let x = x0 + rise * 0.5; x < x1 - rise * 0.45; x += 2.4) this.#line(x, y - rise, x, y - rise - 1.6, 0.5);
    for (let x = x0; x <= x1 + 0.1; x += step) {
      this.#shape([
        [x - 1.1, y - 3],
        [x, y - 8],
        [x + 1.1, y - 3],
        [x + 1.6, GROUND],
        [x - 1.6, GROUND],
      ]);
      if (x + step <= x1 + 0.1) {
        this.#window(x + step / 2, y + 6, 1.5);
        this.#window(x + step / 2, y + 18, 1.1);
      }
    }
    for (let x = x0 + rise * 0.9; x < x1 - rise * 0.7; x += step * 1.4) {
      this.#shape([
        [x - 2, y - rise * 0.28],
        [x, y - rise * 0.82],
        [x + 2, y - rise * 0.28],
      ]);
    }
  }

  gable(x: number, width: number, y: number, height: number): void {
    this.#shape([
      [x - width / 2, GROUND],
      [x - width / 2, y],
      [x, y - height],
      [x + width / 2, y],
      [x + width / 2, GROUND],
    ]);
    this.#line(x, y - height, x, y - height - 4, 0.6);
    this.#window(x, y - height * 0.3, 2.2);
    this.#window(x - width * 0.2, y + 9, 1.3);
    this.#window(x + width * 0.2, y + 9, 1.3);
  }

  wall(x0: number, x1: number, y: number): void {
    this.#g.fillRect(x0, y, x1 - x0, GROUND - y);
    this.#battlements(x0, x1, y);
  }

  bridge(x0: number, x1: number, y: number, arches: number): void {
    const g = this.#g;
    const span = (x1 - x0) / arches;
    const pier = 1.7;
    g.beginPath();
    g.moveTo(x0, y);
    g.lineTo(x1, y);
    g.lineTo(x1, GROUND);
    for (let i = arches; i > 0; i--) {
      const right = x0 + i * span - pier;
      const left = x0 + (i - 1) * span + pier;
      const radius = (right - left) / 2;
      g.lineTo(right, GROUND);
      g.lineTo(right, y + 5 + radius);
      g.arc((right + left) / 2, y + 5 + radius, radius, 0, Math.PI, true);
      g.lineTo(left, GROUND);
    }
    g.lineTo(x0, GROUND);
    g.closePath();
    g.fill();
    this.#battlements(x0, x1, y, 1.3);
  }

  /** The rock under it all. */
  crag(x0: number, x1: number, y: number, roughness: number, seed: number): void {
    const random = seeded(seed);
    const points: [number, number][] = [[x0, GROUND]];
    let drift = 0;
    for (let x = x0; x <= x1; x += 5) {
      const rise = Math.sin(((x - x0) / (x1 - x0)) * Math.PI) ** 0.6;
      drift = drift * 0.55 + (random() - 0.5) * roughness;
      points.push([x, GROUND - (GROUND - y) * rise + drift * rise]);
    }
    points.push([x1, GROUND]);
    this.#shape(points);
  }

  torch(x: number, y: number): void {
    this.torches.push([x, y]);
  }
}

export interface LayerStyle {
  dark: string;
  /** The mist at its foot. */
  haze: string;
  /** Moonlight along its edges. */
  rim: string;
}

export interface Layer {
  picture: HTMLCanvasElement;
  windows: readonly Window[];
  torches: readonly (readonly [number, number])[];
}

/** Paints one layer, `width` × `height` canvas pixels. `fit` sets the units, `lit` says which windows are. */
export function castleLayer(
  [width, height]: readonly [number, number],
  fit: (g: CanvasRenderingContext2D) => void,
  { dark, haze, rim }: LayerStyle,
  lit: () => boolean,
  build: (mason: Mason) => void,
): Layer {
  const body = offscreen(width, height);
  const g = context(body);
  g.save();
  fit(g);
  g.fillStyle = g.strokeStyle = dark;
  g.lineJoin = "round";
  const mason = new Mason(g, lit);
  build(mason);
  g.restore();

  const edge = offscreen(width, height);
  const e = context(edge);
  e.drawImage(body, 0, 0);
  e.globalCompositeOperation = "source-in";
  e.fillStyle = rim;
  e.fillRect(0, 0, width, height);

  g.globalCompositeOperation = "source-atop";
  const mist = g.createLinearGradient(0, height * 0.3, 0, height);
  mist.addColorStop(0, "rgba(0,0,0,0)");
  mist.addColorStop(1, haze);
  g.fillStyle = mist;
  g.fillRect(0, 0, width, height);

  const picture = offscreen(width, height);
  const p = context(picture);
  const pixel = width / 600;
  p.drawImage(edge, pixel * 0.7, -pixel * 0.55);
  p.drawImage(body, 0, 0);
  return { picture, windows: mason.windows, torches: mason.torches };
}
