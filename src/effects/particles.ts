// SPDX-License-Identifier: GPL-3.0-or-later
// Fire, smoke, embers and sparks. Positions are in CSS pixels on the canvas they are drawn on.

import { between, clamp, ease, pick, sprites, TURN, type Puffs } from "./sprites";

interface Particle {
  x: number;
  y: number;
  /** Speed, in pixels a second. */
  vx: number;
  vy: number;
  age: number;
  life: number;
  /** Its size at the start and at the end. */
  from: number;
  to: number;
  alpha: number;
  /** How fast it loses speed, and how it falls or rises. */
  drag: number;
  lift: number;
  angle: number;
  spin: number;
  picture: number;
  /** Sets it apart from the others in what sways and flickers. */
  phase: number;
  puffs?: Puffs;
}

type Kind = "smoke" | "fire" | "ember" | "spark";
const KINDS: readonly Kind[] = ["smoke", "fire", "ember", "spark"];

export class Particles {
  #lists: Record<Kind, Particle[]> = { smoke: [], fire: [], ember: [], spark: [] };
  #time = 0;
  /** The most there can be at once. */
  limit: number;
  /** A square's side: what speeds are measured in. */
  unit: number;

  constructor(limit: number, unit: number) {
    this.limit = limit;
    this.unit = unit;
  }

  get count(): number {
    return KINDS.reduce((sum, kind) => sum + this.#lists[kind].length, 0);
  }

  #add(kind: Kind, particle: Partial<Particle> & Pick<Particle, "x" | "y" | "vx" | "vy" | "life" | "from">): void {
    if (this.count >= this.limit) return;
    this.#lists[kind].push({
      age: 0,
      to: particle.from,
      alpha: 1,
      drag: 1.5,
      lift: 0,
      angle: between(0, TURN),
      spin: between(-1.6, 1.6),
      picture: Math.floor(Math.random() * 4),
      phase: between(0, 9),
      ...particle,
    });
  }

  fire(x: number, y: number, vx: number, vy: number, size: number, life = 0.6): void {
    this.#add("fire", {
      x,
      y,
      vx,
      vy,
      life: life * between(0.7, 1.2),
      from: size * 0.45,
      to: size * between(1, 1.6),
      lift: -this.unit * 1.1,
      drag: 2,
    });
  }

  smoke(
    x: number,
    y: number,
    vx: number,
    vy: number,
    size: number,
    { life = 1.4, alpha = 0.5, puffs = sprites().ash }: { life?: number; alpha?: number; puffs?: Puffs } = {},
  ): void {
    this.#add("smoke", {
      x,
      y,
      vx,
      vy,
      puffs,
      alpha,
      life: life * between(0.7, 1.3),
      from: size * 0.5,
      to: size * between(1.4, 2.2),
      lift: -this.unit * 0.25,
      drag: 1.6,
    });
  }

  spark(x: number, y: number, angle: number, speed: number, life = 0.6): void {
    this.#add("spark", {
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      life: life * between(0.5, 1.3),
      from: between(0.8, 2),
      drag: 1.6,
      lift: this.unit * 5,
    });
  }

  ember(x: number, y: number, vx: number, vy: number, life = 1.8, size = 1): void {
    this.#add("ember", {
      x,
      y,
      vx,
      vy,
      life: life * between(0.6, 1.3),
      from: between(2.2, 5) * size,
      drag: 0.7,
      lift: -this.unit * 0.5,
    });
  }

  step(dt: number): void {
    this.#time += dt;
    for (const kind of KINDS) {
      for (const p of this.#lists[kind]) {
        p.age += dt;
        const slower = Math.exp(-p.drag * dt);
        p.vx *= slower;
        p.vy = p.vy * slower + p.lift * dt;
        // Everything but the sparks sways as it rises.
        if (kind !== "spark") p.vx += Math.sin(p.y * 0.035 + this.#time * 2.4 + p.phase) * this.unit * 0.55 * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.angle += p.spin * dt;
      }
      this.#lists[kind] = this.#lists[kind].filter((p) => p.age < p.life);
    }
  }

  /** Draws them all, `ratio` canvas pixels to a CSS pixel. */
  draw(g: CanvasRenderingContext2D, ratio: number): void {
    const { fire: flames, glow } = sprites();
    const { smoke, fire, ember, spark } = this.#lists;
    const stamp = (picture: HTMLCanvasElement, p: Particle, size: number, alpha: number) => {
      const c = Math.cos(p.angle) * ratio;
      const s = Math.sin(p.angle) * ratio;
      g.globalAlpha = alpha;
      g.setTransform(c, s, -s, c, p.x * ratio, p.y * ratio);
      g.drawImage(picture, -size / 2, -size / 2, size, size);
    };
    const sizeOf = (p: Particle) => p.from + (p.to - p.from) * ease(p.age / p.life);

    g.save();
    for (const p of smoke) {
      const k = p.age / p.life;
      if (p.puffs) stamp(pick(p.puffs, p.picture), p, sizeOf(p), p.alpha * Math.min(1, k * 7) * (1 - k));
    }
    for (const p of fire) {
      const k = p.age / p.life;
      const heat = pick(flames, Math.min(flames.length - 1, Math.floor(k * 6.2)));
      stamp(pick(heat, p.picture), p, sizeOf(p) * 1.15, Math.min(1, k * 12) * (1 - k * k) * 0.95);
    }
    g.globalCompositeOperation = "lighter";
    for (const p of fire) {
      const k = p.age / p.life;
      if (k < 0.4) stamp(glow, p, p.from * 1.9, 0.13 * (1 - k * 2.5));
    }
    g.setTransform(ratio, 0, 0, ratio, 0, 0);
    for (const p of ember) {
      const k = p.age / p.life;
      const size = p.from * 2.6;
      g.globalAlpha = Math.min(1, k * 8) * (1 - k) * (0.72 + 0.28 * Math.sin(p.age * 22 + p.phase));
      g.drawImage(glow, p.x - size / 2, p.y - size / 2, size, size);
    }
    g.lineCap = "round";
    for (const p of spark) {
      const k = clamp(p.age / p.life);
      g.globalAlpha = 1 - k;
      g.lineWidth = p.from;
      g.strokeStyle = k < 0.3 ? "#fff4c4" : k < 0.65 ? "#ffb43c" : "#ff5a1a";
      g.beginPath();
      g.moveTo(p.x, p.y);
      g.lineTo(p.x - p.vx * 0.032, p.y - p.vy * 0.032);
      g.stroke();
    }
    // A darker heart, so that embers show on bright glass too.
    g.globalCompositeOperation = "source-over";
    g.fillStyle = "#e8480c";
    for (const p of ember) {
      g.globalAlpha = clamp(1 - p.age / p.life) * 0.8;
      g.beginPath();
      g.arc(p.x, p.y, p.from * 0.3, 0, TURN);
      g.fill();
    }
    g.restore();
  }
}
