// SPDX-License-Identifier: GPL-3.0-or-later
// The ivy on the frame: leaves that stir in the wind, strands that hang into the arch, and now and
// then a leaf that falls. Units: the window is 600 wide.

import { LEAVES } from "../assets/frame";
import { between, TURN } from "./sprites";

/** One leaf in the picture is this many pixels wide. */
const PICTURE = 64;
/** Where the strands hang from, and how many leaves each has. */
const STRANDS = [
  [128, 134, 7],
  [172, 109, 5],
  [496, 143, 7],
] as const;

interface Falling {
  x: number;
  y: number;
  speed: number;
  age: number;
  life: number;
  size: number;
  angle: number;
  spin: number;
  picture: number;
}

export class Ivy {
  #falling: Falling[] = [];

  /** About one leaf falls every six seconds. */
  step(dt: number): void {
    if (Math.random() < dt * 0.16) {
      const [x = 0, y = 0, , size = 0, picture = 0] = LEAVES[Math.floor(Math.random() * LEAVES.length)] ?? [];
      this.#falling.push({
        x,
        y,
        speed: 6,
        age: 0,
        life: between(3, 5),
        size: size * 1.3,
        angle: between(0, TURN),
        spin: between(-1.6, 1.6),
        picture,
      });
    }
    for (const leaf of this.#falling) {
      leaf.age += dt;
      leaf.speed += (26 - leaf.speed * 1.2) * dt;
      leaf.y += leaf.speed * dt;
      leaf.x += Math.sin(leaf.y * 0.035 + leaf.age * 2.4) * 14 * dt;
      leaf.angle += leaf.spin * dt;
    }
    this.#falling = this.#falling.filter(({ age, life }) => age < life);
  }

  draw(g: CanvasRenderingContext2D, leaves: HTMLCanvasElement, time: number): void {
    const wind = 0.06 + 0.05 * Math.sin(time * 0.31);
    const base = g.getTransform();
    /** Draws a leaf that hangs from (x, y). */
    const leaf = (x: number, y: number, angle: number, size: number, picture: number) => {
      const k = size / 10;
      g.setTransform(base);
      g.translate(x, y);
      g.rotate(angle);
      g.scale(k, k);
      g.drawImage(leaves, picture * PICTURE, 0, PICTURE, PICTURE, -4.5, -8, 16, 16);
    };

    for (const [j, [startX, startY, length]] of STRANDS.entries()) {
      let [x, y, angle]: [number, number, number] = [startX, startY, Math.PI / 2];
      const hung: [number, number, number, number, number][] = [];
      g.setTransform(base);
      g.strokeStyle = "#4a3a1c";
      g.lineWidth = 1.1;
      g.beginPath();
      g.moveTo(x, y);
      for (let i = 0; i < length; i++) {
        angle += Math.sin(time * 1.1 + j * 2 - i * 0.5) * wind * 0.55;
        x += Math.cos(angle) * 5.4;
        y += Math.sin(angle) * 5.4;
        g.lineTo(x, y);
        const picture = (i + j) % 7 === 3 ? 3 : (i + j) % 3;
        hung.push([x, y, angle + (i % 2 ? 0.9 : -0.9), 7.6 - i * 0.45, picture]);
      }
      g.stroke();
      for (const each of hung) leaf(...each);
    }
    for (const [x = 0, y = 0, angle = 0, size = 0, picture = 0] of LEAVES) {
      const stir = Math.sin(time * 1.5 + x * 0.035 + y * 0.021) * wind + Math.sin(time * 3.1 + x) * 0.02;
      leaf(x, y, angle + stir, size, picture);
    }
    for (const { x, y, age, life, size, angle, picture } of this.#falling) {
      g.setTransform(base);
      g.globalAlpha = Math.min(1, (1 - age / life) * 4);
      g.translate(x, y);
      g.rotate(angle);
      // It turns over as it falls.
      g.scale(0.5 + 0.5 * Math.abs(Math.sin(age * 3 + angle)), 1);
      g.drawImage(leaves, picture * PICTURE, 0, PICTURE, PICTURE, -size * 0.7, -size * 0.7, size * 1.4, size * 1.4);
    }
    g.globalAlpha = 1;
    g.setTransform(base);
  }
}
