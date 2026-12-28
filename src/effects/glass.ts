// SPDX-License-Identifier: GPL-3.0-or-later
// The stained glass under the board: a coloured pane per square, no two quite alike, with lead between
// the chambers and gold along the ready-made shapes. Painted once per puzzle and size.

import { context, grain, seeded } from "./noise";

export interface Glass {
  /** Squares along a side. */
  size: number;
  seed: number;
  /** Each square's chamber, undefined where fog hides it. */
  chambers: readonly (number | undefined)[];
  /** Each chamber's colour. */
  colours: readonly string[];
  /** The chambers with a gold edge. */
  shaped: ReadonlySet<number>;
}

const LEAD = "#150a1e";
/** Darker and greyer than any glass, with pale wisps over it. */
const FOG = "#6f7690";

let textures: { silk: HTMLCanvasElement; rough: HTMLCanvasElement; wisps: HTMLCanvasElement } | undefined;

function blend(g: CanvasRenderingContext2D, width: number, texture: HTMLCanvasElement, scale: number, alpha: number) {
  const pattern = g.createPattern(texture, "repeat");
  if (!pattern) return;
  pattern.setTransform(new DOMMatrix().scale(scale));
  g.save();
  g.globalAlpha = alpha;
  g.globalCompositeOperation = "soft-light";
  g.fillStyle = pattern;
  g.fillRect(0, 0, width, width);
  g.restore();
}

/** Paints the glass, `width` CSS pixels wide, at `ratio` canvas pixels to each. */
export function paintGlass(canvas: HTMLCanvasElement, glass: Glass, width: number, ratio: number): void {
  textures ??= { silk: grain(256, 3, 9, 2.4), rough: grain(256, 8, 5, 2.2), wisps: grain(256, 3, 31, 5) };
  canvas.width = canvas.height = Math.round(width * ratio);
  const g = context(canvas);
  g.scale(ratio, ratio);
  const { size, chambers } = glass;
  const side = width / size;
  const random = seeded(glass.seed + 9);
  const between = (low: number, high: number) => low + random() * (high - low);

  chambers.forEach((chamber, cell) => {
    const x = (cell % size) * side;
    const y = Math.floor(cell / size) * side;
    const pane = (style: string | CanvasGradient, alpha = 1) => {
      g.globalAlpha = alpha;
      g.fillStyle = style;
      g.fillRect(x, y, side + 1, side + 1);
      g.globalAlpha = 1;
    };
    pane(chamber === undefined ? FOG : (glass.colours[chamber] ?? FOG));
    // Some panes are darker, some lighter.
    if (random() < 0.56) pane("#1d0730", 0.03 + random() ** 1.5 * 0.27);
    else pane("#fff", random() * 0.17);
    const light = g.createRadialGradient(
      x + side * between(0.3, 0.7),
      y + side * between(0.3, 0.7),
      side * 0.15,
      x + side / 2,
      y + side / 2,
      side * 0.78,
    );
    light.addColorStop(0, "rgba(255,255,255,.12)");
    light.addColorStop(0.55, "rgba(255,255,255,0)");
    light.addColorStop(1, "rgba(25,5,40,.2)");
    pane(light);
  });
  blend(g, width, textures.silk, 1.3, 0.24);
  blend(g, width, textures.rough, 0.2, 0.16);

  // Fog over the squares it hides, in one sheet, so no square's edge shows in it.
  const fog = new Path2D();
  chambers.forEach((chamber, cell) => {
    if (chamber === undefined) fog.rect((cell % size) * side, Math.floor(cell / size) * side, side, side);
  });
  const wisps = g.createPattern(textures.wisps, "repeat");
  if (wisps) {
    wisps.setTransform(new DOMMatrix().scale((side * 2.6) / 256, (side * 1.3) / 256));
    g.save();
    g.globalAlpha = 0.6;
    g.globalCompositeOperation = "screen";
    g.fillStyle = wisps;
    g.fill(fog);
    g.restore();
  }

  // Moonlight from the upper left.
  const moon = g.createRadialGradient(width * 0.3, width * 0.16, 0, width * 0.3, width * 0.16, width * 1.15);
  moon.addColorStop(0, "rgba(255,250,225,.4)");
  moon.addColorStop(0.45, "rgba(255,255,255,0)");
  moon.addColorStop(1, "rgba(40,5,60,.34)");
  g.fillStyle = moon;
  g.fillRect(0, 0, width, width);

  // Each pane's bevel, and the lines between the squares.
  g.strokeStyle = "rgba(255,255,255,.2)";
  g.lineWidth = 1;
  const thin = new Path2D();
  const lead = new Path2D();
  const gold = new Path2D();
  chambers.forEach((chamber, cell) => {
    const column = cell % size;
    const x = column * side;
    const y = Math.floor(cell / size) * side;
    g.beginPath();
    g.moveTo(x + 3, y + side - 4);
    g.lineTo(x + 3, y + 3);
    g.lineTo(x + side - 4, y + 3);
    g.stroke();
    const edge = (other: number | undefined, x0: number, y0: number) => {
      // A wall beside the fog would tell what the fog hides.
      const wall = chamber !== undefined && other !== undefined && chamber !== other;
      const shaped = wall && (glass.shaped.has(chamber) || glass.shaped.has(other));
      for (const path of wall ? (shaped ? [lead, gold] : [lead]) : [thin]) {
        path.moveTo(x0, y0);
        path.lineTo(x + side, y + side);
      }
    };
    if (column < size - 1) edge(chambers[cell + 1], x + side, y);
    if (cell + size < chambers.length) edge(chambers[cell + size], x, y + side);
  });
  const stroke = (path: Path2D, thickness: number, colour: string, offset = 0) => {
    g.save();
    g.translate(offset, offset);
    g.lineCap = "round";
    g.lineWidth = thickness;
    g.strokeStyle = colour;
    g.stroke(path);
    g.restore();
  };
  const thickness = Math.max(3.4, side * 0.1);
  stroke(thin, 1, "rgba(18,8,25,.4)");
  stroke(lead, thickness + 3, "rgba(18,8,25,.28)", 1);
  stroke(lead, thickness, LEAD);
  stroke(gold, thickness * 0.5, "#c98a2c");
  stroke(lead, 1, "rgba(255,240,255,.28)", -thickness * 0.22);
  stroke(gold, thickness * 0.2, "#ffe39a", -thickness * 0.08);
  g.lineWidth = thickness;
  g.strokeStyle = LEAD;
  g.strokeRect(thickness / 2 - 1, thickness / 2 - 1, width - thickness + 2, width - thickness + 2);

  // The wood casts a shade on the glass.
  const reach = width * 0.03;
  for (const [x0, y0, x1, y1, alpha] of [
    [0, 0, 0, reach, 0.5],
    [0, 0, reach, 0, 0.42],
    [0, width, 0, width - reach, 0.16],
    [width, 0, width - reach, 0, 0.2],
  ] as const) {
    const shade = g.createLinearGradient(x0, y0, x1, y1);
    shade.addColorStop(0, `rgba(12,3,20,${alpha})`);
    shade.addColorStop(1, "rgba(12,3,20,0)");
    g.fillStyle = shade;
    g.fillRect(0, 0, width, width);
  }
}
