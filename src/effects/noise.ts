// SPDX-License-Identifier: GPL-3.0-or-later
// Soft and rough textures for the canvases, from seeded noise.

/** Random numbers from 0 to 1 that are the same for a seed every time (mulberry32). */
export function seeded(seed: number): () => number {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Tiling fractal noise from 0 to 1, size × size, starting with this many cells along a side. */
export function noise(size: number, cells: number, seed: number): Float32Array {
  const random = seeded(seed);
  const out = new Float32Array(size * size);
  let strength = 1;
  let sum = 0;
  for (let grid = cells; grid <= size / 2 && strength > 0.05; grid *= 2, strength /= 2) {
    const lattice = Float32Array.from({ length: grid * grid }, random);
    const value = (row: number, column: number) => lattice[(row % grid) * grid + (column % grid)] ?? 0;
    sum += strength;
    for (let i = 0; i < out.length; i++) {
      const x = ((i % size) * grid) / size;
      const y = (Math.floor(i / size) * grid) / size;
      const column = Math.floor(x);
      const row = Math.floor(y);
      const smooth = (t: number) => t * t * (3 - 2 * t);
      const across = smooth(x - column);
      const down = smooth(y - row);
      const above = value(row, column) * (1 - across) + value(row, column + 1) * across;
      const below = value(row + 1, column) * (1 - across) + value(row + 1, column + 1) * across;
      out[i] = (out[i] ?? 0) + strength * (above * (1 - down) + below * down);
    }
  }
  return out.map((value) => value / sum);
}

/** A canvas that is never on the page, at least one pixel each way. */
export function offscreen(width: number, height = width): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(width));
  canvas.height = Math.max(1, Math.round(height));
  return canvas;
}

export function context(canvas: HTMLCanvasElement): CanvasRenderingContext2D {
  const found = canvas.getContext("2d");
  if (!found) throw new Error("no 2D canvas");
  return found;
}

/** A grey texture to blend over colours. `contrast` above 1 pushes it towards black and white. */
export function grain(size: number, cells: number, seed: number, contrast: number): HTMLCanvasElement {
  const canvas = offscreen(size);
  const g = context(canvas);
  const image = g.createImageData(size, size);
  // Clamped to 0 to 255 by the array.
  noise(size, cells, seed).forEach((value, i) => {
    const grey = ((value - 0.5) * contrast + 0.5) * 255;
    image.data.set([grey, grey, grey, 255], i * 4);
  });
  g.putImageData(image, 0, 0);
  return canvas;
}
