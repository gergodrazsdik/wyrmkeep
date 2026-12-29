// SPDX-License-Identifier: GPL-3.0-or-later
// The living board: dragons, fire, smoke, fog, light and portals on two canvases, one below the
// squares' marks and one above them. It is told what is on the board and what a move did, and knows no
// rules. The board can be played without it (Board.svelte then shows still pictures).

import wraithPicture from "../assets/carving/wraith.webp";
import type { Changes } from "../game/changes";
import { cast, drawDragon, type Casting } from "./dragon";
import { Fog } from "./fog";
import { castSeal, drawSeal, GONE, LEAVING, type Emblem, type Seal } from "./emblem";
import { drawBeam } from "./light";
import { context } from "./noise";
import { Pace } from "./pace";
import { Particles } from "./particles";
import { drawPortal } from "./portal";
import { between, clamp, ease, sprites, TURN } from "./sprites";
import { drawWraith } from "./wraith";

/** How far the upper canvas reaches past the glass on each side, as a share of the glass's width. */
export const MARGIN = 0.16;

/** What stays the same for a puzzle. */
export interface BoardPlan {
  size: number;
  /** The squares the fog hides. */
  fog: readonly number[];
  /** Each lantern's square and the last one it shines on. */
  beams: readonly (readonly [number, number])[];
  portals: readonly number[];
}

/** What is on the board now. */
export interface BoardView {
  dragons: readonly number[];
  clashing: ReadonlySet<number>;
  /** Squares where the hint wants a dragon. */
  beckoning: readonly number[];
  /** The haunted chamber's square, once it shows. */
  wraith: number | undefined;
  solved: boolean;
}

interface Dragon {
  cell: number;
  /** Seconds since it landed. */
  age: number;
  /** Still on the board. */
  here: boolean;
  flipped: boolean;
  clashing: boolean;
  /** Sets its breathing apart from the others'. */
  phase: number;
  beat: number;
  reach: number;
  /** How hot its furnace is, from 0 to 1. */
  heat: number;
  /** Breathing fire in this frame. */
  roaring: boolean;
  /** How high it hops, in squares. */
  hop: number;
}

/** A twist's emblem that greets the player. */
interface Greeting {
  emblem: Emblem;
  seal: Seal | undefined;
  /** Seconds since it popped up; negative while it waits. */
  age: number;
  /** Where its middle is, as a share of the glass's width. */
  across: number;
  /** The smoke it leaves in is out. */
  puffed: boolean;
}

/** Something that goes on for a while: `during` gets how far it is, from 0 to 1, and the frame's length. */
interface Job {
  /** Seconds since it began; negative while it waits. */
  time: number;
  length: number;
  during: (progress: number, dt: number) => void;
  after?: () => void;
}

/** Calm scenes run at about half the frames, to spare the battery. */
const CALM_FRAME = 1 / 32;
/** A dragon that was there before the effects were. */
const SETTLED = 9;
/** An emblem comes out of smoke that is already there. */
const SMOKE_FIRST = 0.14;
const PARTICLES = 950;
const PARTICLES_ON_A_PHONE = 520;

/** Shared by every board, so that a new puzzle keeps the lighter setting. */
const pace = new Pace();

/** Moves a value towards another, faster with a higher rate. */
const towards = (from: number, to: number, rate: number, dt: number) => from + (to - from) * (1 - Math.exp(-rate * dt));

/** True for so many moments a second, on average. */
const now = (perSecond: number, dt: number) => Math.random() < perSecond * dt;

export class BoardEffects {
  #plan: BoardPlan;
  #under: HTMLCanvasElement;
  #over: HTMLCanvasElement;
  #view: BoardView = { dragons: [], clashing: new Set(), beckoning: [], wraith: undefined, solved: false };
  #dragons = new Map<number, Dragon>();
  #jobs: Job[] = [];
  #greetings: Greeting[] = [];
  #particles = new Particles(0, 1);
  #fog: Fog;
  #wraith = new Image();
  #casting: Casting | undefined;

  #width = 0;
  #side = 0;
  #margin = 0;
  #ratio = 1;

  #time = 0;
  #fogginess: number;
  #haunting = 0;
  #dim = 0;
  #dimTo = 0;
  #flash = 0;

  #request = 0;
  #last = 0;
  #waited = 0;
  #seen = true;
  #watcher: IntersectionObserver;

  constructor(under: HTMLCanvasElement, over: HTMLCanvasElement, plan: BoardPlan, solved: boolean) {
    this.#under = under;
    this.#over = over;
    this.#plan = plan;
    this.#fog = new Fog(plan.fog, plan.size);
    this.#fogginess = solved ? 0 : 1;
    this.#wraith.src = wraithPicture;
    this.#watcher = new IntersectionObserver((entries) => {
      this.#seen = entries.at(-1)?.isIntersecting ?? true;
      this.#wake();
    });
    this.#watcher.observe(under);
  }

  /** The glass's width in CSS pixels. */
  resize(width: number): void {
    this.#width = width;
    this.#side = width / this.#plan.size;
    this.#margin = Math.round(width * MARGIN);
    this.#ratio = Math.max(1, Math.min(2, window.devicePixelRatio) * pace.quality);
    this.#under.width = this.#under.height = Math.round(width * this.#ratio);
    this.#over.width = this.#over.height = Math.round((width + this.#margin * 2) * this.#ratio);
    this.#particles.unit = this.#side;
    this.#particles.limit = (window.innerWidth < 600 ? PARTICLES_ON_A_PHONE : PARTICLES) * pace.quality;
    this.#fog.resize(this.#side, this.#ratio);
    this.#casting = cast(this.#side, this.#ratio);
    for (const greeting of this.#greetings) greeting.seal = undefined;
    // Resizing cleared the canvases.
    this.#paint(0);
    this.#wake();
  }

  /** Shows the board as it is, and what the last move did to it. Without changes nothing lands or leaves. */
  show(view: BoardView, changes?: Changes): void {
    if (this.#view.solved && !view.solved) {
      // The last move was taken back: the celebration ends.
      this.#jobs = [];
      this.#dimTo = 0;
      for (const dragon of this.#dragons.values()) dragon.hop = 0;
    }
    if (view.wraith !== this.#view.wraith) this.#haunting = 0;
    this.#view = view;
    for (const [cell, dragon] of this.#dragons) {
      if (view.dragons.includes(cell)) continue;
      dragon.here = false;
      this.#dragons.delete(cell);
      if (changes) this.#vanish(cell);
    }
    for (const cell of view.dragons) {
      if (!this.#dragons.has(cell)) this.#arrive(cell, changes !== undefined);
    }
    for (const dragon of this.#dragons.values()) dragon.clashing = view.clashing.has(dragon.cell);
    if (changes) {
      this.#hurry();
      // A hint can rule out many squares at once.
      if (changes.marked.length < 9) for (const cell of changes.marked) this.#scratch(cell);
      if (changes.solved) this.#celebrate(changes.landed.at(-1) ?? view.dragons[0] ?? 0);
      else for (const [a, b] of changes.duels.slice(0, 4)) this.#duel(a, b);
    }
    this.#wake();
  }

  /** A new puzzle rolls in behind smoke. */
  unveil(): void {
    const { ash, dark } = sprites();
    const step = this.#width / 7;
    for (let row = 0; row < 7; row++) {
      for (let column = 0; column < 7; column++) {
        this.#particles.smoke(
          this.#margin + (column + between(0.2, 0.8)) * step,
          this.#margin + (row + between(0.2, 0.8)) * step,
          between(-1.4, 1.4) * this.#side,
          between(-1.2, 0.4) * this.#side,
          this.#width * 0.3,
          { life: 1.25, alpha: 1, puffs: (row + column) % 3 ? ash : dark },
        );
      }
    }
    this.#wake();
  }

  /** The twists' emblems pop up in smoke in the middle, stay a moment, then spin away in more smoke. */
  greet(emblems: readonly Emblem[]): void {
    this.#greetings = emblems.map((emblem, i) => ({
      emblem,
      seal: undefined,
      age: -0.45 - i * 0.22,
      across: 0.5 + (i - (emblems.length - 1) / 2) * 0.42,
      puffed: false,
    }));
    this.#dimTo = emblems.length > 0 ? 0.4 : 0;
    this.#wake();
  }

  /** The player has begun: the emblems leave at once. */
  #hurry(): void {
    if (this.#greetings.length === 0) return;
    for (const greeting of this.#greetings) {
      // One that hasn't come yet doesn't.
      greeting.puffed ||= greeting.age < 0;
      greeting.age = greeting.age < 0 ? GONE : Math.max(greeting.age, LEAVING);
    }
    this.#dimTo = 0;
  }

  /** The width of an emblem's seal. */
  get #sealSize(): number {
    return this.#width * (this.#greetings.length > 1 ? 0.34 : 0.4);
  }

  /** A burst of smoke and embers around an emblem. */
  #puff(greeting: Greeting, count: number): void {
    const { ash, dark, pale } = sprites();
    const radius = this.#sealSize / 2;
    const x = this.#margin + greeting.across * this.#width;
    const y = this.#margin + this.#width / 2;
    for (let i = 0; i < count; i++) {
      const angle = between(0, TURN);
      const [c, s] = [Math.cos(angle), Math.sin(angle)];
      const speed = radius * between(0.4, 2.2);
      const from = radius * between(0, 0.8);
      this.#particles.smoke(x + c * from, y + s * from, c * speed, s * speed, radius * 1.05, {
        life: 1.35,
        alpha: 1,
        puffs: i % 3 === 0 ? pale : i % 3 === 1 ? ash : dark,
      });
      if (i % 2) this.#particles.ember(x + c * radius, y + s * radius, c * speed, s * speed, 1.2);
    }
  }

  stop(): void {
    cancelAnimationFrame(this.#request);
    this.#watcher.disconnect();
    this.#request = -1;
  }

  /** A square's middle, on the upper canvas. */
  #centre(cell: number): [number, number] {
    const { size } = this.#plan;
    return [
      this.#margin + ((cell % size) + 0.5) * this.#side,
      this.#margin + (Math.floor(cell / size) + 0.5) * this.#side,
    ];
  }

  /** The same on the lower one, which has no margin. */
  #middle(cell: number): [number, number] {
    const [x, y] = this.#centre(cell);
    return [x - this.#margin, y - this.#margin];
  }

  #mouth({ cell, flipped }: Dragon): [number, number] {
    const [x, y] = this.#centre(cell);
    return [x + (flipped ? -1 : 1) * this.#side * 0.27, y - this.#side * 0.29];
  }

  #later(wait: number, length: number, during: Job["during"], after?: () => void): void {
    this.#jobs.push({ time: -wait, length, during, ...(after && { after }) });
  }

  // What happens to dragons and squares.

  #arrive(cell: number, landing: boolean): void {
    const dragon: Dragon = {
      cell,
      age: landing ? 0 : SETTLED,
      here: true,
      flipped: (cell * 7 + Math.floor(cell / this.#plan.size)) % 2 === 1,
      clashing: false,
      phase: between(0, 9),
      beat: 0,
      reach: 0,
      heat: 0,
      roaring: false,
      hop: 0,
    };
    this.#dragons.set(cell, dragon);
    if (!landing) return;
    // Dust and sparks when its feet touch the glass.
    this.#later(
      0.26,
      0.01,
      () => undefined,
      () => {
        if (!dragon.here) return;
        const { ash, pale } = sprites();
        const side = this.#side;
        const [x, y] = this.#centre(cell);
        for (let i = 0; i < 15; i++) {
          const angle = between(0, TURN);
          const speed = side * between(1, 2.6);
          this.#particles.smoke(
            x,
            y + side * 0.34,
            Math.cos(angle) * speed,
            Math.sin(angle) * speed * 0.32,
            side * 0.34,
            { life: 0.9, puffs: i % 2 ? pale : ash },
          );
        }
        for (let i = 0; i < 14; i++) {
          this.#particles.spark(x, y + side * 0.35, -TURN / 4 + between(-1.3, 1.3), side * between(1.5, 4.2), 0.5);
        }
        for (let i = 0; i < 6; i++) {
          this.#particles.ember(
            x + between(-0.3, 0.3) * side,
            y + side * 0.3,
            between(-12, 12),
            -side * between(0.4, 1.1),
          );
        }
      },
    );
  }

  #vanish(cell: number): void {
    const { ash, dark } = sprites();
    const side = this.#side;
    const [x, y] = this.#centre(cell);
    for (let i = 0; i < 16; i++) {
      this.#particles.smoke(
        x + between(-0.22, 0.22) * side,
        y + between(-0.25, 0.25) * side,
        between(-0.6, 0.6) * side,
        -side * between(0.1, 0.9),
        side * 0.45,
        { life: 1, alpha: 0.6, puffs: i % 2 ? dark : ash },
      );
      this.#particles.ember(
        x + between(-0.3, 0.3) * side,
        y + between(-0.3, 0.3) * side,
        between(-1, 1) * side,
        -side * between(0.2, 1.4),
        1.1,
      );
    }
  }

  /** A cross is cut into the glass. */
  #scratch(cell: number): void {
    const side = this.#side;
    const [x, y] = this.#centre(cell);
    for (let i = 0; i < 5; i++) {
      this.#particles.smoke(
        x + between(-0.2, 0.2) * side,
        y + between(-0.2, 0.2) * side,
        between(-0.5, 0.5) * side,
        between(-0.5, 0.3) * side,
        side * 0.2,
        { life: 0.7, alpha: 0.4, puffs: sprites().pale },
      );
      this.#particles.spark(
        x + between(-0.15, 0.15) * side,
        y + between(-0.15, 0.15) * side,
        between(0, TURN),
        side * between(0.8, 2.2),
        0.3,
      );
    }
  }

  /** A dragon breathes fire along (dx, dy), about `reach` pixels far. */
  #breathe(dragon: Dragon, dx: number, dy: number, reach: number, length: number, wait: number): void {
    const distance = Math.hypot(dx, dy) || 1;
    const ux = dx / distance;
    const uy = dy / distance;
    const speed = reach * 2.5;
    this.#later(wait, length, (_, dt) => {
      if (!dragon.here) return;
      if (Math.abs(dx) > 1) dragon.flipped = dx < 0;
      dragon.roaring = true;
      const side = this.#side;
      const [x, y] = this.#mouth(dragon);
      for (let i = 0; i < 380 * dt; i++) {
        const aside = between(-0.2, 0.2);
        const [c, s] = [Math.cos(aside), Math.sin(aside)];
        const v = speed * between(0.75, 1.1);
        this.#particles.fire(x, y, (ux * c - uy * s) * v, (ux * s + uy * c) * v, side * between(0.2, 0.42), 0.55);
      }
      if (now(14, dt)) {
        this.#particles.smoke(x + dx * 0.6, y + dy * 0.6, ux * speed * 0.2, uy * speed * 0.2 - 12, side * 0.6, {
          life: 1.2,
          alpha: 0.34,
          puffs: sprites().dark,
        });
      }
      if (now(40, dt)) {
        this.#particles.spark(x, y, Math.atan2(uy, ux) + between(-0.4, 0.4), speed * between(0.7, 1.5), 0.5);
      }
    });
  }

  /** Two dragons that guard each other trade fire. */
  #duel(a: number, b: number): void {
    const one = this.#dragons.get(a);
    const other = this.#dragons.get(b);
    if (!one || !other) return;
    const [ax, ay] = this.#centre(a);
    const [bx, by] = this.#centre(b);
    const [dx, dy] = [bx - ax, by - ay];
    const reach = Math.max(this.#side * 0.55, Math.hypot(dx, dy) * 0.52);
    this.#breathe(one, dx, dy, reach, 0.8, 0.32);
    this.#breathe(other, -dx, -dy, reach, 0.8, 0.32);
    this.#later(0.55, 0.55, (_, dt) => {
      for (let i = 0; i < 90 * dt; i++) {
        this.#particles.spark((ax + bx) / 2, (ay + by) / 2, between(0, TURN), this.#side * between(2, 6), 0.5);
      }
    });
  }

  /** The board darkens, every dragon roars in turn from the last one out, and the light comes back. */
  #celebrate(from: number): void {
    const side = this.#side;
    const [fromX, fromY] = this.#centre(from);
    this.#dimTo = 0.66;
    let end = 0;
    for (const dragon of this.#dragons.values()) {
      const [x, y] = this.#centre(dragon.cell);
      const wait = 0.35 + (Math.hypot(x - fromX, y - fromY) / this.#width) * 1.3;
      end = Math.max(end, wait);
      this.#breathe(dragon, (dragon.flipped ? -1 : 1) * side * 0.55, -side, side * 1.25, 0.95, wait);
      this.#later(
        wait,
        0.95,
        (progress, dt) => {
          dragon.hop = Math.sin(progress * Math.PI) * 0.22;
          if (now(26, dt)) {
            this.#particles.ember(x + between(-0.5, 0.5) * side, y, between(-20, 20), -side * between(0.8, 2.4), 2.4);
          }
        },
        () => {
          dragon.hop = 0;
        },
      );
    }
    this.#later(
      end + 0.75,
      0.02,
      () => undefined,
      () => {
        this.#dimTo = 0;
        this.#flash = 1;
        for (let i = 0; i < 90; i++) {
          this.#particles.ember(
            this.#margin + between(0, this.#width),
            this.#margin + between(0.2, 1) * this.#width,
            between(-20, 20),
            -side * between(0.6, 2.6),
            3,
            1.1,
          );
        }
        const middle = this.#margin + this.#width / 2;
        for (let i = 0; i < 60; i++) {
          this.#particles.spark(middle, middle, between(0, TURN), this.#width * between(0.4, 1.3), 0.9);
        }
      },
    );
  }

  // Frames.

  #wake(): void {
    if (this.#request === 0) this.#request = requestAnimationFrame(this.#tick);
  }

  #tick = (time: number): void => {
    this.#request = 0;
    const since = (time - this.#last) / 1000;
    this.#last = time;
    this.#waited += Math.min(0.05, since);
    const lighter = pace.frame(since);
    if (lighter) this.resize(this.#width);
    if (this.#isBusy() || this.#waited > CALM_FRAME) {
      this.#paint(Math.min(0.05, this.#waited));
      this.#waited = 0;
    }
    if (this.#seen) this.#wake();
  };

  #isBusy(): boolean {
    return (
      this.#jobs.length > 0 ||
      this.#greetings.length > 0 ||
      this.#flash > 0.02 ||
      Math.abs(this.#dim - this.#dimTo) > 0.01 ||
      this.#particles.count > 60 ||
      [...this.#dragons.values()].some(({ age, reach }) => age < 0.8 || reach > 0.03)
    );
  }

  #paint(dt: number): void {
    if (this.#width === 0) return;
    this.#time += dt;
    this.#step(dt);
    this.#drawUnder();
    this.#drawOver();
  }

  #step(dt: number): void {
    const { solved, wraith } = this.#view;
    this.#dim = towards(this.#dim, this.#dimTo, this.#dimTo ? 5 : 3, dt);
    this.#flash = towards(this.#flash, 0, 2.6, dt);
    this.#fogginess = towards(this.#fogginess, solved ? 0 : 1, solved ? 1.1 : 4, dt);
    this.#haunting = towards(this.#haunting, wraith === undefined ? 0 : 1, 1.4, dt);
    for (const job of this.#jobs) {
      const waiting = job.time < 0;
      job.time += dt;
      if (job.time >= 0 && (waiting || job.time < job.length)) job.during(clamp(job.time / job.length), dt);
      if (job.time >= job.length) job.after?.();
    }
    this.#jobs = this.#jobs.filter((job) => job.time < job.length);
    this.#attend(dt);
    for (const dragon of this.#dragons.values()) this.#stir(dragon, dt);
    this.#drift(dt);
    this.#particles.step(dt);
  }

  /** The emblems' smoke, when they come and when they are about to be gone. */
  #attend(dt: number): void {
    if (this.#greetings.length === 0) return;
    for (const greeting of this.#greetings) {
      const waiting = greeting.age < -SMOKE_FIRST;
      greeting.age += dt;
      if (waiting && greeting.age >= -SMOKE_FIRST) this.#puff(greeting, 44);
      if (greeting.age > LEAVING) this.#dimTo = 0;
      if (!greeting.puffed && greeting.age > LEAVING + (GONE - LEAVING) * 0.45) {
        greeting.puffed = true;
        this.#puff(greeting, 52);
      }
    }
    // The size depends on how many there are, so they go together.
    if (this.#greetings.every(({ age }) => age >= GONE)) this.#greetings = [];
  }

  /** A dragon's wings, its heat, and its smoke or the flames around it. */
  #stir(dragon: Dragon, dt: number): void {
    const side = this.#side;
    dragon.age += dt;
    const landing = dragon.age < 0.55;
    const beating = landing || dragon.roaring;
    dragon.reach = towards(dragon.reach, beating ? 1 : 0, beating ? 14 : 5, dt);
    dragon.beat += dt * (landing ? 19 : 13);
    dragon.heat = towards(dragon.heat, dragon.roaring ? 1 : 0, dragon.roaring ? 12 : 2.4, dt);
    dragon.roaring = false;
    if (dragon.clashing && dragon.age > 0.6) {
      const [x, y] = this.#centre(dragon.cell);
      if (now(13, dt)) {
        const at = x + between(-0.38, 0.38) * side;
        this.#particles.fire(at, y + side * 0.42, between(-5, 5), -side * 0.4, side * 0.3, 0.7);
      }
      if (now(3, dt)) {
        this.#particles.smoke(x + between(-0.3, 0.3) * side, y, 0, -side * 0.5, side * 0.5, {
          life: 1.6,
          alpha: 0.3,
          puffs: sprites().dark,
        });
      }
    } else if (Math.sin(this.#time * 0.8 + dragon.phase * 3) > 0.82 && now(9, dt)) {
      const [x, y] = this.#mouth(dragon);
      const ahead = dragon.flipped ? -1 : 1;
      this.#particles.smoke(x, y, ahead * side * 0.22, -side * 0.14, side * 0.16, {
        life: 1.5,
        alpha: 0.42,
        puffs: sprites().pale,
      });
    }
  }

  /** Embers around the hint's squares, and now and then one that rises over the board. */
  #drift(dt: number): void {
    const side = this.#side;
    for (const cell of this.#view.beckoning) {
      if (!now(15, dt)) continue;
      const [x, y] = this.#centre(cell);
      const angle = between(0, TURN);
      const [c, s] = [Math.cos(angle), Math.sin(angle)];
      this.#particles.ember(x + c * side * 0.42, y + s * side * 0.42, -s * side * 0.5, (c * 0.5 - 0.2) * side, 1, 0.9);
    }
    if (now(0.9, dt)) {
      const x = this.#margin + between(0, this.#width);
      this.#particles.ember(x, this.#margin + this.#width, between(-8, 8), -side * between(0.5, 1.2), 3.4, 0.7);
    }
    const { wraith } = this.#view;
    if (wraith !== undefined && now(5, dt)) {
      const [x, y] = this.#centre(wraith);
      this.#particles.smoke(
        x + between(-0.25, 0.25) * side,
        y + side * 0.4,
        between(-6, 6),
        -side * 0.12,
        side * 0.32,
        { life: 1.8, alpha: 0.3, puffs: sprites().dark },
      );
    }
  }

  #drawUnder(): void {
    const g = context(this.#under);
    g.setTransform(this.#ratio, 0, 0, this.#ratio, 0, 0);
    g.clearRect(0, 0, this.#width, this.#width);
    this.#fog.draw(g, this.#side, this.#fogginess, this.#time);
    for (const [i, [from, to]] of this.#plan.beams.entries()) {
      const [x, y] = this.#middle(from);
      const [endX, endY] = this.#middle(to);
      // On to the far edge of the last square.
      const half = this.#side / 2;
      const [dx, dy] = [endX - x + Math.sign(endX - x) * half, endY - y + Math.sign(endY - y) * half];
      drawBeam(g, { x, y, dx, dy }, this.#side, this.#time, i);
    }
    for (const [i, cell] of this.#plan.portals.entries()) {
      drawPortal(g, ...this.#middle(cell), this.#side, this.#time + i * 5);
    }
  }

  #drawOver(): void {
    const g = context(this.#over);
    const side = this.#side;
    const margin = this.#margin;
    const width = this.#width;
    g.setTransform(this.#ratio, 0, 0, this.#ratio, 0, 0);
    g.globalAlpha = 1;
    g.clearRect(0, 0, width + margin * 2, width + margin * 2);
    if (this.#dim > 0.004) {
      g.fillStyle = `rgba(14,4,24,${this.#dim})`;
      g.fillRect(margin, margin, width, width);
    }
    if (this.#view.wraith !== undefined) {
      const [x, y] = this.#centre(this.#view.wraith);
      const across = side * 1.36 * (0.86 + 0.14 * this.#haunting);
      // It doesn't float over the frame.
      const inside = (at: number) => clamp(at, margin + across * 0.47, margin + width - across * 0.47);
      drawWraith(g, this.#wraith, [inside(x), inside(y)], [side, across, this.#ratio], this.#haunting, this.#time);
    }
    if (this.#casting) for (const dragon of this.#dragons.values()) this.#drawDragon(g, this.#casting, dragon);
    for (const greeting of this.#greetings) {
      if (greeting.age < 0 || greeting.age >= GONE) continue;
      greeting.seal ??= castSeal(greeting.emblem, this.#sealSize, this.#ratio);
      const y = margin + width * (0.5 + Math.sin(this.#time * 2.2 + greeting.across * 5) * 0.006);
      drawSeal(g, greeting.seal, margin + greeting.across * width, y, greeting.age);
    }
    this.#particles.draw(g, this.#ratio);
    if (this.#flash > 0.01) {
      const middle = margin + width / 2;
      const light = g.createRadialGradient(middle, middle, 0, middle, middle, width * 0.8);
      light.addColorStop(0, `rgba(255,225,150,${this.#flash * 0.75})`);
      light.addColorStop(1, "rgba(255,140,50,0)");
      g.globalCompositeOperation = "lighter";
      g.fillStyle = light;
      g.fillRect(margin, margin, width, width);
      g.globalCompositeOperation = "source-over";
    }
  }

  #drawDragon(g: CanvasRenderingContext2D, casting: Casting, dragon: Dragon): void {
    const side = this.#side;
    const [x, y] = this.#centre(dragon.cell);
    const down = ease(clamp(dragon.age / 0.3));
    /** How far off the glass it is. */
    const up = 1 - down + dragon.hop * 2;
    const size = casting.size * (1.75 - 0.75 * down) * (1 + Math.sin(this.#time * 1.7 + dragon.phase) * 0.012);
    const stance = { size, flipped: dragon.flipped, beat: dragon.beat, reach: dragon.reach };

    const pool = side * (0.86 + up * 0.3);
    g.globalAlpha = clamp(1 - up * 0.6) * down;
    g.drawImage(casting.pool, x - pool / 2, y + side * 0.33, pool, pool * 0.26);
    g.globalAlpha = 1;
    drawDragon(
      g,
      casting.shadow,
      { ...stance, x: x + side * (0.045 + up * 0.1), y: y + side * (0.075 + up * 0.2), alpha: down * 0.8 },
      this.#ratio,
    );
    const at = { ...stance, x, y: y - (1 - down) * side * 0.9 - dragon.hop * side };
    drawDragon(g, casting.cool, { ...at, alpha: down }, this.#ratio);
    if (dragon.heat > 0.02) drawDragon(g, casting.hot, { ...at, alpha: dragon.heat * down }, this.#ratio);
  }
}
