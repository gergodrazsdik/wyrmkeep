// SPDX-License-Identifier: GPL-3.0-or-later
// Paints the night behind the pages, in the browser, with the masons that build the castle over the board.
// art/night.ts serves this file and saves what it returns.
import { castleLayer, type Mason } from "../../src/effects/castle";
import { context, noise, offscreen, seeded } from "../../src/effects/noise";
import { moon } from "../../src/effects/scenery";

const HEADER = "<!-- SPDX-License-Identifier: GPL-3.0-or-later --><!-- Made by art/night.ts. -->";
const svg = (width: number, height: number, inside: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">${HEADER}${inside}</svg>\n`;
const round = (value: number) => Math.round(value * 10) / 10;

/** Stars on a square tile. */
function stars(side: number, count: number, seed: number, [least, most]: readonly [number, number]): string {
  const random = seeded(seed);
  let dots = "";
  for (let i = 0; i < count; i++) {
    const radius = least + (most - least) * random() ** 4;
    const [x, y] = [random(), random()].map((at) => round(4 + at * (side - 8)));
    const colour = ["#fff", "#ffe9c8", "#d9d4ff"][Math.floor(random() * 3)] ?? "#fff";
    dots += `<circle cx="${x}" cy="${y}" r="${round(radius)}" fill="${colour}" opacity="${round(0.2 + random() * 0.8)}"/>`;
  }
  return svg(side, side, dots);
}

/** Hills on a tile that joins itself: waves that fit its width. */
function hills(width: number, height: number, colour: string): string {
  const random = seeded(12);
  const waves = [2, 3, 5, 9, 17, 31].map((turns) => ({ turns, at: random() * 7, high: 0.24 / turns ** 0.62 }));
  let path = `M0 ${height}`;
  for (let x = 0; x <= width; x += 10) {
    let y = 0.5;
    for (const { turns, at, high } of waves) y += high * Math.sin((x / width) * turns * 2 * Math.PI + at);
    path += `L${x} ${round(height * Math.min(0.95, Math.max(0.03, y)))}`;
  }
  return svg(width, height, `<path fill="${colour}" d="${path}V${height}z"/>`);
}

/** Pines on a tile that joins itself. */
function pines(width: number, height: number, count: number, seed: number, colour: string): string {
  const random = seeded(seed);
  let path = `M0 ${height}V${Math.round(height * 0.8)}H${width}V${height}z`;
  const pine = (x: number, high: number) => {
    const tiers = 5 + Math.floor(random() * 3);
    const top = height - high;
    const wide = high * (0.17 + random() * 0.05);
    const side = (direction: number) => {
      const points: string[] = [];
      for (let i = 1; i <= tiers; i++) {
        const down = top + (high * 0.92 * i) / tiers;
        const out = wide * (i / tiers) ** 0.85 * (0.85 + random() * 0.3);
        points.push(`${Math.round(x + direction * out)} ${Math.round(down + high * 0.02)}`);
        if (i < tiers) points.push(`${Math.round(x + direction * out * 0.45)} ${Math.round(down - high * 0.012)}`);
      }
      return points;
    };
    path += `M${Math.round(x)} ${Math.round(top)}L${side(1).join("L")}V${height}H${Math.round(x - wide)}L${side(-1).reverse().join("L")}z`;
  };
  for (let i = 0; i < count; i++) {
    const x = ((i + random() * 0.8) / count) * width;
    // Groves and clearings.
    const grove = 0.62 + 0.24 * Math.sin((x / width) * 4 * Math.PI + seed) + 0.1 * Math.sin((x / width) * 14 * Math.PI);
    const high = height * Math.min(0.98, grove * (0.7 + random() * 0.45));
    pine(x, high);
    // What reaches over one edge comes in at the other.
    if (x < high * 0.3) pine(x + width, high);
    if (x > width - high * 0.3) pine(x - width, high);
  }
  return svg(width, height, `<path fill="${colour}" d="${path}"/>`);
}

/** A bank of fog that joins itself left and right, thin at the top and the bottom. */
function fog(): HTMLCanvasElement {
  const size = 160;
  const canvas = offscreen(size, size / 2);
  const g = context(canvas);
  const image = g.createImageData(size, size / 2);
  const cloud = noise(size, 3, 31);
  for (let i = 0; i < image.data.length / 4; i++) {
    const down = Math.floor(i / size) / (size / 2);
    const thick = Math.min(1, Math.max(0, ((cloud[i] ?? 0) - 0.34) * 2.6));
    const soft = Math.sin(Math.PI * down) ** 1.3;
    image.data.set([196, 158, 208, 255 * thick * soft], i * 4);
  }
  g.putImageData(image, 0, 0);
  return canvas;
}

function keep(mason: Mason): void {
  mason.crag(-16, 316, 128, 13, 6);
  mason.crag(60, 262, 112, 9, 19);
  mason.tower(40, 11, 128, { roof: 27 });
  mason.wall(40, 78, 142);
  mason.tower(80, 15, 104, { roof: 40, turrets: [[-1, 14, 0.45]] });
  mason.wall(80, 118, 124);
  mason.tower(108, 9, 92, { roof: 28 });
  mason.gable(124, 20, 110, 18);
  mason.tower(146, 26, 72, {
    turrets: [
      [-1, 12, 0.36],
      [1, 20, 0.36],
    ],
  });
  mason.tower(141, 9, 52, { roof: 34, base: 74, flag: true });
  mason.tower(153, 6, 60, { roof: 20, base: 74 });
  mason.hall(160, 208, 108, 14, 8);
  mason.tower(212, 13, 88, { roof: 38, turrets: [[1, 16, 0.45]] });
  mason.wall(212, 246, 130);
  mason.tower(238, 9, 114, { roof: 25 });
  mason.bridge(242, 276, 140, 3);
  mason.tower(280, 12, 124, { roof: 30 });
}

function castle(): HTMLCanvasElement {
  const [width, height] = [880, 512] as const;
  const scale = width / 320;
  const random = seeded(77);
  const { picture, windows } = castleLayer(
    [width, height],
    (g) => {
      g.scale(scale, scale);
      g.translate(10, height / scale - 170);
    },
    { dark: "#190b27", haze: "rgba(70,34,88,.75)", rim: "rgba(214,150,190,.42)" },
    () => random() < 0.4,
    keep,
  );
  const g = context(picture);
  g.scale(scale, scale);
  g.translate(10, height / scale - 170);
  for (const [x, y, size] of windows) {
    const glow = g.createRadialGradient(x, y, 0, x, y, size * 4);
    glow.addColorStop(0, "rgba(255,190,100,.5)");
    glow.addColorStop(1, "rgba(255,170,80,0)");
    g.fillStyle = glow;
    g.fillRect(x - size * 4, y - size * 4, size * 8, size * 8);
    g.fillStyle = "#ffd68a";
    g.beginPath();
    g.ellipse(x, y, size * 0.6, size * 1.5, 0, 0, Math.PI * 2);
    g.fill();
  }
  return picture;
}

/** File names, and either an SVG's text or a picture as a data URL. */
export function paint(): Record<string, string> {
  return {
    "stars.svg": stars(620, 120, 5, [0.4, 1.3]),
    "bright-stars.svg": stars(790, 26, 9, [0.7, 1.9]),
    "hills.svg": hills(1500, 220, "#3a1f57"),
    "far-pines.svg": pines(790, 120, 40, 3, "#25123a"),
    "pines.svg": pines(1130, 200, 36, 8, "#10071b"),
    "moon.webp": moon(170).toDataURL("image/webp", 0.8),
    "fog.webp": fog().toDataURL("image/webp", 0.6),
    "castle.webp": castle().toDataURL("image/webp", 0.4),
  };
}
