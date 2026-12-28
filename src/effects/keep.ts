// SPDX-License-Identifier: GPL-3.0-or-later
// Everything around the board: the painted sky, the dragon that flies over the castle, the frame's
// carvings that move, and the ivy. Three canvases: the sky, what moves in it (both behind the frame),
// and what moves on the frame. Units: the window is 600 wide.

import leavesPicture from "../assets/carving/leaves.webp";
import { PARTS, WINDOWS, type Part, type PartName } from "../assets/frame";
import type { Changes } from "../game/changes";
import { Ivy } from "./ivy";
import { context, offscreen } from "./noise";
import { Pace } from "./pace";
import { Particles } from "./particles";
import { ARCH, CASTLE, opening, paintScenery, type Scenery } from "./scenery";
import { between, clamp, pick, sprites } from "./sprites";
import { drawWyrm, type View, type Wings } from "./wyrm";

/** How far the upper canvas reaches past the window on each side, in units. */
export const MARGIN = 28;

/** Seconds the dragon takes for a round. */
const ROUND = 27;
/** The moment in it that a still picture shows: the dragon is far off, beside the moon. */
const STILL = 10.8;
const CALM_FRAME = 1 / 32;

/** Where the flying dragon is. It passes close by once a round. */
function flight(time: number): [number, number, number] {
  const angle = (time * Math.PI * 2) / ROUND;
  return [
    9.4 * Math.sin(angle),
    2.15 - 1.95 * Math.cos(angle) + 0.4 * Math.sin(angle * 2 + 0.7),
    15.5 - 6.4 * Math.cos(angle),
  ];
}

/** A carving's turn, in radians, and how far it is stretched. `alarm` runs from 0 to 1. */
const MOVES: Record<PartName, (t: number, alarm: number) => [turn: number, stretch: number]> = {
  wingT: (t, alarm) => {
    const beat = Math.max(0, Math.sin(t * 0.42)) ** 6;
    const turn = Math.sin(t * 0.9) * 0.025 - beat * 0.13 * (1 + Math.sin(t * 5.2)) * 0.5;
    return [turn - alarm * 0.12 * Math.sin(t * 11), 1 - beat * 0.05];
  },
  wingL: (t, alarm) => [Math.sin(t * 0.8 + 1) * 0.03 + alarm * 0.07 * Math.sin(t * 12), 1 + 0.05 * Math.sin(t * 0.8)],
  wingR: (t, alarm) => [
    -Math.sin(t * 0.74 + 3) * 0.03 - alarm * 0.07 * Math.sin(t * 12 + 1),
    1 + 0.05 * Math.sin(t * 0.74 + 2),
  ],
  headL: (t, alarm) => [Math.sin(t * 0.55) * 0.07 + Math.sin(t * 0.23 + 1) * 0.05 - alarm * 0.12, 1],
  headR: (t, alarm) => [-Math.sin(t * 0.5 + 2) * 0.07 - Math.sin(t * 0.21) * 0.05 + alarm * 0.12, 1],
  headT: (t, alarm) => [Math.sin(t * 0.47 + 4) * 0.06 + Math.sin(t * 0.19) * 0.06 + alarm * 0.1, 1],
};

/** The top dragon's mouth, where its smoke and fire come from. */
const MOUTH = PARTS.find(({ name }) => name === "headT")?.mouth ?? [0, 0];

/** How bright a window is. Most stay lit; one in six goes dark for a while every few minutes. */
const lamplight = (i: number, time: number): number =>
  i % 6 === 2 ? clamp((Math.sin(time * (0.034 + (i % 5) * 0.006) + i * 7.31) + 0.93) * 22) : 1;

/** A lit window: a glow, and a pane with a pointed top. */
function lampPicture(): HTMLCanvasElement {
  const canvas = offscreen(64);
  const g = context(canvas);
  g.globalAlpha = 0.55;
  g.drawImage(sprites().glow, 0, 0);
  g.globalAlpha = 1;
  g.fillStyle = "#ffd98c";
  g.beginPath();
  g.moveTo(27, 43);
  g.lineTo(27, 28);
  g.quadraticCurveTo(28, 22, 32, 19);
  g.quadraticCurveTo(36, 22, 37, 28);
  g.lineTo(37, 43);
  g.fill();
  return canvas;
}

/** A copy that casts a shadow. A strip of square pictures keeps each one's shadow to itself. */
function shaded(picture: HTMLImageElement, blur: number, [x, y]: readonly [number, number], strip = false) {
  const canvas = offscreen(picture.naturalWidth, picture.naturalHeight);
  const g = context(canvas);
  const { width, height } = canvas;
  g.shadowColor = "rgba(20,6,10,.72)";
  g.shadowBlur = blur;
  g.shadowOffsetX = x;
  g.shadowOffsetY = y;
  const step = strip ? height : width;
  for (let left = 0; left < width; left += step) {
    g.save();
    g.beginPath();
    g.rect(left, 0, step, height);
    g.clip();
    g.drawImage(picture, left, 0, step, height, left, 0, step, height);
    g.restore();
  }
  return canvas;
}

async function loaded(source: string): Promise<HTMLImageElement> {
  const image = new Image();
  image.src = source;
  await image.decode();
  return image;
}

interface Pictures {
  leaves: HTMLCanvasElement;
  parts: readonly (readonly [Part, HTMLCanvasElement])[];
  lamp: HTMLCanvasElement;
}

let loading: Promise<Pictures> | undefined;

function loadPictures(): Promise<Pictures> {
  loading ??= (async () => {
    const [leaves, ...parts] = await Promise.all([leavesPicture, ...PARTS.map(({ picture }) => picture)].map(loaded));
    if (!leaves) throw new Error("no leaves");
    return {
      leaves: shaded(leaves, 5, [2, 4], true),
      parts: PARTS.flatMap((part, i) => {
        const picture = parts[i];
        return picture ? [[part, shaded(picture, 7, [3, 5])] as const] : [];
      }),
      lamp: lampPicture(),
    };
  })();
  return loading;
}

export class KeepEffects {
  #scene: HTMLCanvasElement;
  #sky: HTMLCanvasElement;
  #over: HTMLCanvasElement;
  /** Whether it moves. If not, it is painted once for each size. */
  #moving: boolean;
  #pictures: Pictures;
  #scenery: Scenery | undefined;
  #ivy = new Ivy();
  #particles = new Particles(400, 60);
  #pace = new Pace();
  #wings: Wings = { beat: 0, glide: 0 };

  #width = 0;
  #height = 0;
  /** Canvas pixels to a unit. */
  #scale = 1;

  #time = 0;
  /** How upset the carved dragons are, from 0 to 1. */
  #alarm = 0;
  /** Seconds the top one goes on breathing fire. */
  #roar = 0;

  #request = 0;
  #last = 0;
  #waited = 0;
  #seen = true;
  #watcher: IntersectionObserver;

  /** Loads the pictures first. */
  static async start(
    scene: HTMLCanvasElement,
    sky: HTMLCanvasElement,
    over: HTMLCanvasElement,
    moving: boolean,
  ): Promise<KeepEffects> {
    return new KeepEffects(scene, sky, over, moving, await loadPictures());
  }

  private constructor(
    scene: HTMLCanvasElement,
    sky: HTMLCanvasElement,
    over: HTMLCanvasElement,
    moving: boolean,
    pictures: Pictures,
  ) {
    this.#scene = scene;
    this.#sky = sky;
    this.#over = over;
    this.#moving = moving;
    this.#pictures = pictures;
    this.#watcher = new IntersectionObserver((entries) => {
      this.#seen = entries.at(-1)?.isIntersecting ?? true;
      this.#wake();
    });
    this.#watcher.observe(over);
  }

  /** The window's size in CSS pixels. */
  resize(width: number, height: number): void {
    this.#width = width;
    this.#height = height;
    const ratio = Math.max(1, Math.min(2, window.devicePixelRatio) * this.#pace.quality);
    this.#scale = (width / ARCH.width) * ratio;
    this.#scenery = paintScenery(this.#scene, this.#scale);
    this.#sky.width = this.#scene.width;
    this.#sky.height = this.#scene.height;
    this.#over.width = Math.round((ARCH.width + MARGIN * 2) * this.#scale);
    this.#over.height = Math.round(height * ratio + MARGIN * 2 * this.#scale);
    this.#particles.limit = 400 * this.#pace.quality;
    this.#paint(0);
    this.#wake();
  }

  /** What a move did on the board: a duel wakes the carved dragons, and the end makes the top one roar. */
  react({ duels, solved }: Changes): void {
    if (!this.#moving) return;
    if (duels.length > 0) this.#alarm = 1;
    if (solved) this.#roar = 1.25;
  }

  stop(): void {
    cancelAnimationFrame(this.#request);
    this.#watcher.disconnect();
    this.#request = -1;
  }

  #wake(): void {
    if (this.#moving && this.#request === 0) this.#request = requestAnimationFrame(this.#tick);
  }

  #tick = (time: number): void => {
    this.#request = 0;
    const since = (time - this.#last) / 1000;
    this.#last = time;
    this.#waited += Math.min(0.05, since);
    if (this.#pace.frame(since)) this.resize(this.#width, this.#height);
    if (this.#roar > 0 || this.#alarm > 0.3 || this.#particles.count > 60 || this.#waited > CALM_FRAME) {
      this.#paint(Math.min(0.05, this.#waited));
      this.#waited = 0;
    }
    if (this.#seen) this.#wake();
  };

  #paint(dt: number): void {
    if (!this.#scenery) return;
    this.#time += dt;
    const g = context(this.#over);
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, this.#over.width, this.#over.height);
    g.setTransform(this.#scale, 0, 0, this.#scale, MARGIN * this.#scale, MARGIN * this.#scale);
    if (this.#moving) this.#step(dt);
    this.#drawSky(this.#scenery, g, dt);
    this.#drawFrame(g);
    this.#particles.draw(g, this.#scale);
  }

  #step(dt: number): void {
    this.#alarm *= Math.exp(-dt * 0.9);
    const [x, y] = [MOUTH[0] + MARGIN, MOUTH[1] + MARGIN];
    if (this.#roar > 0) {
      this.#roar -= dt;
      this.#alarm = 1;
      for (let i = 0; i < 300 * dt; i++) {
        const angle = 2.62 + between(-0.2, 0.2);
        const speed = between(120, 216);
        this.#particles.fire(x, y, Math.cos(angle) * speed, Math.sin(angle) * speed, between(11, 24), 0.55);
      }
      if (Math.random() < 30 * dt) {
        this.#particles.spark(x, y, 2.62 + between(-0.4, 0.4), between(180, 360), 0.5);
      }
    } else if (Math.sin((this.#time + 20) * 0.37) > 0.8 && Math.random() < dt * 9) {
      this.#particles.smoke(x, y, -15, -2.4, 12, { life: 1.7, puffs: sprites().pale });
    }
    for (const [torchX, torchY] of this.#scenery?.front.torches ?? []) {
      if (Math.random() > dt * 20) continue;
      const at = [MARGIN + CASTLE.x + torchX * CASTLE.narrower, MARGIN + CASTLE.y + torchY] as const;
      this.#particles.fire(at[0] + between(-2, 2), at[1], between(-3, 3), -10, 20, 0.6);
      if (Math.random() < 0.16) this.#particles.ember(at[0], at[1], between(-6, 6), -25, 1.6, 0.5);
    }
    this.#ivy.step(dt);
    this.#particles.step(dt);
  }

  #drawSky({ front, shade }: Scenery, over: CanvasRenderingContext2D, dt: number): void {
    const { width, height } = ARCH;
    const g = context(this.#sky);
    g.setTransform(this.#scale, 0, 0, this.#scale, 0, 0);
    g.clearRect(0, 0, width, height);
    g.save();
    g.clip(opening());

    // The first pass comes soon after the start.
    const time = this.#moving ? this.#time + 3 : STILL;
    const position = flight(time);
    const near = position[2] < 12.6;
    if (!near) this.#drawWyrm(g, time, position, dt);
    g.drawImage(front.picture, 0, 0, width, height);
    for (const [i, [x, y, size]] of front.windows.entries()) {
      const across = size * 8.4;
      g.globalAlpha = lamplight(i, this.#time + 9);
      g.drawImage(
        this.#pictures.lamp,
        CASTLE.x + x * CASTLE.narrower - across / 2,
        CASTLE.y + y - across / 2,
        across,
        across,
      );
    }
    // Mist drifts past.
    g.globalAlpha = 0.26;
    for (let i = 0; i < 9; i++) {
      const x = ((i * 137 + this.#time * (5 + (i % 3) * 3)) % (width + 240)) - 120;
      g.drawImage(pick(sprites().pale, i), x - 90, 200 + (i % 3) * 12, 210, 50);
    }
    g.globalAlpha = 1;
    g.drawImage(shade, 0, 0, width, height);
    g.restore();
    if (near) {
      // Close by, it flies in front of the title.
      over.save();
      over.clip(opening());
      this.#drawWyrm(over, time, position, dt);
      over.restore();
    }
  }

  #drawWyrm(g: CanvasRenderingContext2D, time: number, position: [number, number, number], dt: number): void {
    const [toX, toY, toZ] = flight(time + 0.12);
    const [fromX, fromY, fromZ] = flight(time - 0.12);
    const forward = [toX - fromX, toY - fromY, toZ - fromZ] as const;
    const climb = forward[1] / Math.hypot(...forward);
    const { beat, glide } = this.#wings;
    const gliding = climb < -0.06 || Math.sin(time * 0.37) > 0.72;
    this.#wings = {
      glide: glide + ((gliding ? 1 : 0) - glide) * (1 - Math.exp(-dt * 1.6)),
      beat: beat + dt * (4.6 + climb * 5) * (1 - glide * 0.55),
    };
    const view: View = {
      position,
      forward,
      bank: -0.42,
      turn: 0.32,
      focus: 186,
      x: ARCH.width / 2,
      y: 168,
      light: [0.55, 0.5, 0.62],
      scale: 0.82,
    };
    const { at, aim, unit } = drawWyrm(g, time, view, this.#wings);
    // On the close pass it breathes fire.
    const along = (time % ROUND) / ROUND;
    if (along < 0.045 || along > 0.085) return;
    const length = Math.hypot(...aim) || 1;
    for (let i = 0; i < 170 * dt; i++) {
      this.#particles.fire(
        MARGIN + at[0],
        MARGIN + at[1],
        (aim[0] / length) * unit * between(5, 8),
        (aim[1] / length) * unit * between(5, 8) + between(-6, 6),
        unit * between(0.5, 0.95),
        0.5,
      );
    }
  }

  /** The towers' windows, the heads and wings, and the ivy. */
  #drawFrame(g: CanvasRenderingContext2D): void {
    const { lamp, parts, leaves } = this.#pictures;
    const time = this.#time + 20;
    g.save();
    for (const [i, [x = 0, y = 0, width = 0, height = 0]] of WINDOWS.entries()) {
      g.globalAlpha = lamplight(i + 50, time);
      g.drawImage(lamp, x - width * 3.3, y - height * 2.55, width * 6.6, height * 5.1);
    }
    g.globalAlpha = 1;
    for (const [part, picture] of parts) this.#drawPart(g, part, picture, time);
    this.#ivy.draw(g, leaves, time);
    g.restore();
  }

  #drawPart(g: CanvasRenderingContext2D, part: Part, picture: HTMLCanvasElement, time: number): void {
    const [pivotX, pivotY] = part.pivot;
    const [turn, stretch] = MOVES[part.name](time, this.#alarm);
    g.save();
    g.translate(pivotX, pivotY);
    g.rotate(turn);
    g.scale(stretch, 1);
    g.translate(-pivotX, -pivotY);
    g.drawImage(picture, part.x, part.y, part.width, part.height);
    const blinking = this.#alarm < 0.2 && Math.sin(time * 0.9 + pivotX) > 0.985;
    if (part.eye && !blinking) {
      const [x, y, r] = part.eye;
      const bright = clamp(0.55 + 0.45 * Math.sin(time * 0.6 + pivotX) + this.#alarm);
      g.globalCompositeOperation = "lighter";
      g.globalAlpha = 0.35 + bright * 0.5;
      g.drawImage(sprites().glow, x - r * 4, y - r * 4, r * 8, r * 8);
      g.globalCompositeOperation = "source-over";
      g.globalAlpha = 1;
      for (const [colour, across, down] of [
        [this.#alarm > 0.3 ? "#ff7a2a" : "#ffc94d", r, r * 0.78],
        ["#1a0805", r * 0.24, r * 0.74],
      ] as const) {
        g.fillStyle = colour;
        g.beginPath();
        g.ellipse(x, y, across, down, 0, 0, Math.PI * 2);
        g.fill();
      }
    }
    g.restore();
  }
}
