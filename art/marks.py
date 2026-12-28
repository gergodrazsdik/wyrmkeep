# SPDX-License-Identifier: GPL-3.0-or-later
# /// script
# requires-python = ">=3.12"
# dependencies = ["numpy==2.5.3", "pillow==13.0.0", "scipy==1.18.1"]
# ///
"""Carve the marks, a cross and a dot, and make the parchment. `just marks` runs this.

The marks are pressed into the glass and lit from the top left: the near wall falls dark, the far wall
catches light. The output is in src/assets/marks/.
"""

from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage

OUT = Path(__file__).resolve().parent.parent / "src" / "assets" / "marks"
SIZE = 144
FINE = 4


def randoms(seed, count):
    """The game's own random numbers (mulberry32), so the grain is the prototype's."""
    mask = 0xFFFFFFFF
    a = seed
    values = []
    for _ in range(count):
        a = (a + 0x6D2B79F5) & mask
        t = ((a ^ (a >> 15)) * (a | 1)) & mask
        t ^= (t + (((t ^ (t >> 7)) * (t | 61)) & mask)) & mask
        values.append((t ^ (t >> 14)) / 2**32)
    return np.array(values)


def noise(size, cells, seed):
    """Tiling fractal noise from 0 to 1."""
    grids = []
    while cells <= size / 2 and 0.5 ** len(grids) > 0.05:
        grids.append(cells)
        cells *= 2
    lattices = np.split(randoms(seed, sum(g * g for g in grids)), np.cumsum([g * g for g in grids])[:-1])
    out = np.zeros((size, size))
    for octave, (g, lattice) in enumerate(zip(grids, lattices)):
        at = np.arange(size) * g / size
        low = at.astype(int)
        t = at - low
        t = t * t * (3 - 2 * t)
        high = (low + 1) % g
        table = lattice.reshape(g, g)
        rows = [table[y][:, low] * (1 - t) + table[y][:, high] * t for y in (low, high)]
        out += 0.5**octave * (rows[0] * (1 - t[:, None]) + rows[1] * t[:, None])
    return out / sum(0.5**i for i in range(len(grids)))


def engrave(draw, depth, floor, soft=0.012, chip=0.5):
    """The shape that draw() paints, in hundredths of the square, as a carving with its own light."""
    big = Image.new("L", (SIZE * FINE, SIZE * FINE))
    draw(ImageDraw.Draw(big), SIZE * FINE / 100)
    cut = np.asarray(big.resize((SIZE, SIZE), Image.Resampling.BOX), float) / 255
    cut = ndimage.gaussian_filter(cut, SIZE * soft)
    grain = noise(128, 16, 41)[np.ix_(*[np.arange(SIZE) * 128 // SIZE] * 2)]
    edge = (cut > 0.02) & (cut < 0.98)
    cut = np.clip(cut + edge * (grain - 0.5) * chip, 0, 1)
    slope = np.zeros_like(cut)
    slope[1:-1, 1:-1] = (cut[1:-1, 2:] - cut[1:-1, :-2]) * -0.55 + (cut[2:, 1:-1] - cut[:-2, 1:-1]) * -0.75
    slope *= SIZE / 60 * depth
    dark = np.clip(cut * floor + np.maximum(0, -slope) * 0.8, 0, 1)
    light = np.clip(slope * 0.75, 0, 1)
    share = light / (light + dark * (1 - light) + 1e-6)
    channels = [low + span * share for low, span in [(20, 235), (8, 242), (26, 206)]]
    return Image.fromarray(np.stack([*channels, np.maximum(dark, light) * 255], -1).round().astype(np.uint8))


def groove(pen, scale, x0, y0, x1, y1, width):
    """A cut that is widest in the middle."""
    length = np.hypot(x1 - x0, y1 - y0)
    nx, ny = -(y1 - y0) / length * width * 1.7, (x1 - x0) / length * width * 1.7
    t = np.linspace(0, 1, 40)[:, None]
    start, end, middle = np.array([x0, y0]), np.array([x1, y1]), np.array([x0 + x1, y0 + y1]) / 2

    def side(sign):
        return (1 - t) ** 2 * start + 2 * t * (1 - t) * (middle + np.array([nx, ny]) * sign) + t * t * end

    pen.polygon([tuple(p) for p in np.concatenate([side(1), side(-1)[::-1]]) * scale], fill=255)


def cross(pen, scale):
    groove(pen, scale, 25, 27, 75, 74, 6.4)
    groove(pen, scale, 74, 25, 27, 76, 6.4)


def dot(pen, scale):
    pen.ellipse([40.5 * scale, 41 * scale, 59.5 * scale, 59 * scale], fill=255)


def parchment():
    grain = np.clip((noise(256, 4, 21) - 0.5) * 1.5 + 0.5, 0, 1)[..., None]
    low, high = np.array([226, 202, 150]), np.array([246, 231, 194])
    return Image.fromarray((low + (high - low) * grain).round().astype(np.uint8))


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    engrave(cross, depth=1.15, floor=0.74).save(OUT / "cross.webp", quality=88, method=6)
    engrave(dot, depth=1, floor=0.5, soft=0.016).save(OUT / "dot.webp", quality=88, method=6)
    parchment().save(OUT / "parchment.webp", quality=70, method=6)


if __name__ == "__main__":
    main()
