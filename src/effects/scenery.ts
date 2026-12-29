// SPDX-License-Identifier: GPL-3.0-or-later
// The night over the keep: sky, stars, moon and clouds, two castles far off and one in front. Painted
// once for a size. Units: the arch is 600 wide and 244 high.

import { castleLayer, type Layer, type Mason } from "./castle";
import { context, offscreen, seeded } from "./noise";
import { blurred, pick, sprites, TURN } from "./sprites";

export const ARCH = { width: 600, height: 244 };
/** The castles are drawn in units of their own, a little narrower, from 76 below the arch's top. */
export const CASTLE = { x: 30, y: 76, narrower: 0.9 };
const MOON = { x: 452, y: 152, radius: 25 };

export interface Scenery {
  /** The castle in front, which the dragon flies behind. */
  front: Layer;
  /** The arch's shade on the sky. */
  shade: HTMLCanvasElement;
}

/** The arch's opening. */
export function opening(): Path2D {
  return new Path2D("M56 249V199C89 125 188 90 300 90S511 125 544 199V249Z");
}

/** The moon with its seas, soft at the rim. */
export function moon(size: number): HTMLCanvasElement {
  const canvas = offscreen(size);
  const g = context(canvas);
  g.scale(canvas.width, canvas.width);
  g.fillStyle = "#fff3dc";
  g.fillRect(0, 0, 1, 1);
  // Its seas.
  for (const [x, y, width, alpha] of [
    [0.42, 0.4, 0.3, 0.34],
    [0.58, 0.34, 0.2, 0.26],
    [0.36, 0.6, 0.22, 0.24],
    [0.6, 0.62, 0.26, 0.2],
    [0.52, 0.5, 0.14, 0.2],
  ] as const) {
    const sea = g.createRadialGradient(x, y, 0, x, y, width * 0.62);
    sea.addColorStop(0, `rgba(176,128,140,${alpha * 1.5})`);
    sea.addColorStop(0.6, `rgba(176,128,140,${alpha})`);
    sea.addColorStop(1, "rgba(176,128,140,0)");
    g.fillStyle = sea;
    g.fillRect(0, 0, 1, 1);
  }
  const shade = g.createRadialGradient(0.62, 0.4, 0, 0.5, 0.5, 0.42);
  shade.addColorStop(0.3, "rgba(255,240,215,0)");
  shade.addColorStop(1, "rgba(170,96,130,.75)");
  g.fillStyle = shade;
  g.fillRect(0, 0, 1, 1);
  // A soft rim.
  g.globalCompositeOperation = "destination-in";
  const edge = g.createRadialGradient(0.5, 0.5, 0, 0.5, 0.5, 0.5);
  for (const [at, alpha] of [
    [0, 1],
    [0.62, 1],
    [0.76, 0.72],
    [0.88, 0.2],
    [1, 0],
  ] as const) {
    edge.addColorStop(at, `rgba(0,0,0,${alpha})`);
  }
  g.fillStyle = edge;
  g.fillRect(0, 0, 1, 1);
  return canvas;
}

function farKeep(mason: Mason): void {
  mason.crag(150, 460, 146, 10, 3);
  mason.crag(-20, 200, 140, 12, 8);
  mason.crag(400, 640, 138, 12, 5);
  mason.tower(214, 7, 122, { roof: 17 });
  mason.tower(226, 10, 128);
  mason.hall(228, 262, 138, 7);
  mason.tower(268, 6, 118, { roof: 20 });
  mason.bridge(268, 356, 144, 7);
  mason.tower(362, 8, 124, { roof: 19, turrets: [[1, 6, 0.5]] });
  mason.gable(378, 14, 134, 10);
  mason.tower(392, 6, 130, { roof: 14 });
}

function middleKeep(mason: Mason): void {
  mason.crag(-20, 250, 142, 14, 21);
  mason.crag(396, 640, 144, 14, 9);
  mason.tower(70, 10, 92, { roof: 30, turrets: [[1, 16, 0.5]] });
  mason.hall(76, 118, 120, 11, 7);
  mason.tower(160, 9, 104, { roof: 28, turrets: [[-1, 12, 0.5]] });
  mason.wall(162, 206, 134);
  mason.tower(182, 12, 118, { flag: true });
  mason.tower(206, 7, 122, { roof: 18 });
  mason.tower(420, 8, 116, { roof: 22, turrets: [[1, 10, 0.5]] });
  mason.wall(420, 452, 134);
  mason.gable(438, 15, 128, 13);
  mason.tower(536, 11, 96, { roof: 30, turrets: [[-1, 14, 0.5]] });
  mason.hall(498, 534, 122, 10, 7);
  mason.tower(552, 14, 118);
}

function frontKeep(mason: Mason): void {
  mason.crag(-30, 190, 148, 13, 14);
  mason.crag(420, 640, 146, 13, 17);
  mason.crag(150, 460, 163, 6, 2);
  mason.tower(48, 11, 126, { roof: 24 });
  mason.wall(48, 84, 146);
  mason.tower(104, 23, 112, {
    turrets: [
      [-1, 10, 0.4],
      [1, 15, 0.36],
    ],
  });
  mason.tower(97, 7, 98, { roof: 25, base: 114 });
  mason.torch(110, 107);
  mason.gable(130, 17, 138, 14);
  mason.tower(145, 9, 120, { roof: 30, flag: true });
  mason.bridge(149, 196, 150, 5);
  mason.tower(198, 7, 142, { roof: 15 });
  mason.tower(456, 8, 134, { roof: 20 });
  mason.bridge(458, 480, 150, 3);
  mason.tower(486, 10, 112, { roof: 32, turrets: [[-1, 12, 0.5]] });
  mason.tower(510, 25, 114, { turrets: [[1, 13, 0.36]] });
  mason.torch(507, 109);
  mason.tower(518, 6, 100, { roof: 20, base: 116 });
  mason.hall(522, 556, 136, 11, 7);
  mason.tower(560, 11, 122, { roof: 26 });
}

/** A lit window that doesn't change: a glow, and a pane with a pointed top. */
function pane(g: CanvasRenderingContext2D, x: number, y: number, s: number): void {
  g.globalCompositeOperation = "lighter";
  g.globalAlpha = 0.5;
  g.drawImage(sprites().glow, x - s * 5, y - s * 5, s * 10, s * 10);
  g.globalCompositeOperation = "source-over";
  g.globalAlpha = 1;
  g.fillStyle = "#ffd68a";
  g.beginPath();
  g.moveTo(x - s * 0.62, y + s * 1.7);
  g.lineTo(x - s * 0.62, y - s * 0.3);
  g.quadraticCurveTo(x - s * 0.5, y - s * 1.2, x, y - s * 1.7);
  g.quadraticCurveTo(x + s * 0.5, y - s * 1.2, x + s * 0.62, y - s * 0.3);
  g.lineTo(x + s * 0.62, y + s * 1.7);
  g.fill();
}

/** Paints everything behind the front castle, and returns that one. `scale` is canvas pixels to a unit. */
export function paintScenery(canvas: HTMLCanvasElement, scale: number): Scenery {
  const { width, height } = ARCH;
  const { ash, dark, pale } = sprites();
  const pixels = [Math.round(width * scale), Math.round(height * scale)] as const;
  [canvas.width, canvas.height] = pixels;
  const g = context(canvas);
  g.scale(scale, scale);
  g.clip(opening());

  const sky = g.createLinearGradient(0, 80, 0, height);
  sky.addColorStop(0, "#0d0a2e");
  sky.addColorStop(0.45, "#3a1d63");
  sky.addColorStop(0.78, "#a03c78");
  sky.addColorStop(1, "#f08a5c");
  g.fillStyle = sky;
  g.fillRect(0, 0, width, height);

  const random = seeded(4);
  g.fillStyle = "#fff";
  for (let i = 0; i < 90; i++) {
    g.globalAlpha = random() * 0.8;
    const size = random() < 0.12 ? 1.05 : 0.56;
    g.beginPath();
    g.arc(random() * width, random() * height * 0.62, size, 0, TURN);
    g.fill();
  }
  g.globalAlpha = 1;

  for (const [reach, alpha] of [
    [MOON.radius * 6, 0.42],
    [MOON.radius * 2.3, 0.5],
  ] as const) {
    const halo = g.createRadialGradient(MOON.x, MOON.y, 0, MOON.x, MOON.y, reach);
    halo.addColorStop(0, `rgba(255,226,186,${alpha})`);
    halo.addColorStop(0.35, `rgba(255,200,170,${alpha * 0.42})`);
    halo.addColorStop(1, "rgba(255,170,170,0)");
    g.fillStyle = halo;
    g.fillRect(0, 0, width, height);
  }
  const disc = MOON.radius * 2.6;
  g.drawImage(moon(disc * scale), MOON.x - disc / 2, MOON.y - disc / 2, disc, disc);

  const cloud = (x: number, y: number, w: number, h: number, alpha: number, picture: HTMLCanvasElement) => {
    g.globalAlpha = alpha;
    g.drawImage(picture, x - w / 2, y - h / 2, w, h);
    g.globalAlpha = 1;
  };
  for (let i = 0; i < 24; i++) {
    const [x, y, w, h] = [random() * width, 116 + random() * 80, 120 + random() * 150, 14 + random() * 24];
    cloud(x, y, w, h, 0.14 + random() * 0.2, pick(i % 3 ? pale : dark, i));
  }
  cloud(MOON.x - 18, MOON.y + 13, 150, 13, 0.34, pick(ash, 1));
  cloud(MOON.x + 26, MOON.y - 5, 110, 8, 0.2, pick(ash, 2));

  const fit = (h: CanvasRenderingContext2D) => {
    h.scale(scale, scale);
    h.translate(CASTLE.x, CASTLE.y);
    h.scale(CASTLE.narrower, 1);
  };
  const put = ({ picture, windows }: Layer) => {
    g.drawImage(picture, 0, 0, width, height);
    g.save();
    g.translate(CASTLE.x, CASTLE.y);
    g.scale(CASTLE.narrower, 1);
    for (const window of windows) pane(g, ...window);
    g.restore();
  };
  put(
    castleLayer(
      pixels,
      fit,
      { dark: "#7d3f80", haze: "rgba(190,96,140,.85)", rim: "rgba(255,190,180,.5)" },
      () => false,
      farKeep,
    ),
  );
  for (let i = 0; i < 12; i++) cloud(random() * width, 216 + random() * 22, 170, 26, 0.28, pick(pale, i));
  put(
    castleLayer(
      pixels,
      fit,
      { dark: "#43204f", haze: "rgba(130,62,112,.7)", rim: "rgba(255,170,160,.55)" },
      () => random() < 0.45,
      middleKeep,
    ),
  );
  for (let i = 0; i < 9; i++) cloud(random() * width, 230 + random() * 14, 190, 24, 0.22, pick(pale, i));

  const front = castleLayer(
    pixels,
    fit,
    { dark: "#170a22", haze: "rgba(74,32,74,.55)", rim: "rgba(255,176,140,.5)" },
    () => random() < 0.62,
    frontKeep,
  );
  const edge = offscreen(...pixels);
  const e = context(edge);
  e.scale(scale, scale);
  e.strokeStyle = "rgba(12,3,20,.45)";
  e.lineWidth = 8;
  e.stroke(opening());
  return { front, shade: blurred(edge, 3 * scale) };
}
