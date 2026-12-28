# SPDX-License-Identifier: GPL-3.0-or-later
# /// script
# requires-python = ">=3.12"
# dependencies = ["numba==0.68.1", "numpy==2.5.3", "pillow==13.0.0", "scipy==1.18.1", "shapely==2.2.0"]
# ///
"""Carve the oak frame, its moving parts and the ivy leaves. `just carving` runs this.

The pictures and frame.json (where the parts go, the ivy, the lit windows) land in src/assets/carving/.
"""

import json, numpy as np, math
import relief as R
from relief import *
from PIL import Image

Kq = 4.2  # pixels per unit
R.K = Kq
X0, Y0, X1, Y1 = -24, -14, 624, 839


def bez(p, q, r, s, n=40):
    return [
        tuple(
            (1 - t) ** 3 * a + 3 * (1 - t) ** 2 * t * b + 3 * (1 - t) * t * t * c + t**3 * d
            for a, b, c, d in zip(p, q, r, s)
        )
        for t in np.linspace(0, 1, n)
    ]


SKY = (
    [(60, 246), (60, 200)]
    + bez((60, 200), (92, 128), (190, 94), (300, 94))
    + bez((300, 94), (410, 94), (508, 128), (540, 200))
    + [(540, 246)]
)
s = Relief(X0, Y0, X1, Y1, Kq)
X, Y = s.grid()
hole = s.mask(SKY) | ((X > 60) & (X < 540) & (Y > 269) & (Y < 749))
solid = hole | ((X > 60) & (X < 540) & (Y > 240) & (Y < 275))
# back boards
ARCH = bez((3, 196), (60, 96), (190, 62), (300, 62)) + bez((300, 62), (410, 62), (540, 96), (597, 196))
body = s.mask(ARCH + [(599, 832), (1, 832)])
s.put(
    (slice(None), slice(None)),
    np.where(X < 300, np.minimum(X - 3, 1), np.minimum(597 - X, 1)).clip(-2, 1)
    - 1.5 * ((Y > 262) & (Y < 745)).astype(np.float32),
    body,
)
# mouldings that run round the sky and the board
d = ndimage.distance_transform_edt(~s.mask(SKY)) / Kq
prof = lambda d, W: (
    6
    + 4 * np.sqrt(np.clip(1 - ((d - 3) / 3.2) ** 2, 0, 1)) * (d < 6.2)
    + np.where((d >= 6.2) & (d < W - 3.4), 2.2 + 0.8 * np.sin((d - 6.2) / (W - 9.6) * math.pi), 0)
    + 3 * np.sqrt(np.clip(1 - ((d - W + 1.6) / 1.7) ** 2, 0, 1))
)
s.put((slice(None), slice(None)), prof(d, 17).astype(np.float32), (d > 0) & (d < 17) & (Y < 244))
dx = np.maximum(np.maximum(60 - X, X - 540), 0)
dy = np.maximum(np.maximum(269 - Y, Y - 749), 0)
db = np.hypot(dx, dy)
strip = np.where(
    db < 1.6,
    7 + 1.4 * np.sqrt(np.clip(1 - ((db - 0.8) / 0.9) ** 2, 0, 1)),
    np.where(db < 11.6, 6, 6 + 2 * np.sqrt(np.clip(1 - ((db - 12.8) / 1.3) ** 2, 0, 1))),
).astype(np.float32)
s.put((slice(None), slice(None)), strip, (db > 0) & (db < 14) & (Y > 246) & (Y < 758))
s.put((slice(None), slice(None)), np.full_like(X, 6.5), (X > 56) & (X < 544) & (Y > 244) & (Y < 269))
s.put(
    (slice(None), slice(None)),
    (6 + 2.4 * np.sqrt(np.clip(1 - ((Y - 246) / 1.8) ** 2, 0, 1))).astype(np.float32),
    (X > 50) & (X < 550) & (np.abs(Y - 246) < 1.8),
)
mir = lambda m, x: 600 - x if m else x


def castle(m):
    f = lambda x: mir(m, x)
    g = -1 if m else 1
    w = lambda a, b: (min(f(a), f(b)), max(f(a), f(b)))
    # back row
    s.tower(f(64), 8, 70, 170, 4, 20, [(0, 82, 1.5, 3)])
    s.tower(f(100), 7, 66, 140, 3, 18, [(0, 77, 1.3, 2.6)])
    s.tower(f(6), 7.5, 96, 215, 3, 22, [(0, 108, 1.3, 2.8), (0, 130, 1.3, 2.8)])
    s.wall(*w(60, 118), 98, 150, 4)
    s.wall(*w(4, 58), 128, 205, 5)
    # keep
    s.tower(
        f(36),
        13,
        72,
        206,
        6,
        0 if m else 34,
        [(-5, 90, 1.7, 3.6), (4.5, 96, 1.7, 3.6), (0, 118, 2, 4.2)],
        flag=not m,
    )
    if m:
        s.tower(f(40), 6, 50, 72, 8, 20, [(0, 60, 1.2, 2.6)])
        s.tower(f(27), 4, 60, 74, 10, 13)
    s.gable(f(84), 12, 112, 15, 150, 8)
    s.window(f(84), 112, 2.2, 4.4)
    s.window(f(78), 126, 1.4, 3)
    s.window(f(90), 126, 1.4, 3)
    s.tower(f(58), 8, 106, 206, 9, 24, [(0, 118, 1.5, 3.2), (0, 138, 1.5, 3.2)], flag=m)
    s.tower(f(110), 6.5, 96, 136, 8, 17, [(0, 107, 1.2, 2.6)])
    s.gable(f(16), 12, 146, 14, 206, 9)
    s.window(f(16), 146, 2, 4.2)
    s.window(f(11), 162, 1.4, 3)
    s.window(f(21), 162, 1.4, 3)
    s.tower(f(39), 8.5, 150, 212, 11, 0, [(0, 166, 1.6, 3.4)])
    s.tower(f(-1), 6, 150, 212, 11, 17, [(0, 163, 1.2, 2.6)])


def shield(cx, cy, w, h, z, em=None, kind=0):
    P = [
        (cx - w, cy - h * 0.95),
        (cx - w * 0.45, cy - h * 0.86),
        (cx, cy - h),
        (cx + w * 0.45, cy - h * 0.86),
        (cx + w, cy - h * 0.95),
    ] + [
        (cx + w * c, cy + h * q)
        for c, q in (
            (1.02, -0.3),
            (0.97, 0.1),
            (0.8, 0.48),
            (0.45, 0.8),
            (0, 1.05),
            (-0.45, 0.8),
            (-0.8, 0.48),
            (-0.97, 0.1),
            (-1.02, -0.3),
        )
    ]
    s.plate(P, z, 1.4, 2.2, rim=1.8, rimh=1.3, emblem=em, dome=1.4)
    if kind == 1:  # a moon and star
        a = [
            (cx + math.cos(t) * w * 0.62 - 1, cy - 1 + math.sin(t) * w * 0.62)
            for t in np.linspace(0.9, 5.4, 30)
        ]
        b_ = [
            (cx + 1.6 + math.cos(t) * w * 0.46, cy - 1 + math.sin(t) * w * 0.46)
            for t in np.linspace(5.2, 1.1, 30)
        ]
        s.plate(a + b_, z + 3, 1.4, 1.7)
        s.plate(
            [
                (cx + w * 0.28 + math.cos(t) * q, cy - 1 + math.sin(t) * q)
                for t, q in ((-math.pi / 2 + i * math.pi / 5, 3.4 if i % 2 == 0 else 1.4) for i in range(10))
            ],
            z + 3.4,
            0.8,
            1.4,
        )


def rosette(x, y, r, z):
    for k, (n, q, o) in enumerate(((9, 1, 0), (7, 0.68, 0.3))):
        for i in range(n):
            a = i / n * math.tau + o
            s.leaf(x, y, a, r * q, r * 0.3 * q, z + k * 1.4)
    s.ball(x, y, z + 2, r * 0.2)


def capital(cx, y, w, z):
    s.plate([(cx - w - 3, y), (cx + w + 3, y), (cx + w + 3, y + 4), (cx - w - 3, y + 4)], z + 7, 1, 1.5)
    s.plate(
        [(cx - w - 1, y + 4), (cx + w + 1, y + 4), (cx + w - 1, y + 11), (cx - w + 1, y + 11)],
        z + 5,
        1.5,
        1.5,
    )
    for q in (-1, 1):
        t = np.linspace(0, 11, 40)
        s.tube(
            [
                (
                    cx + q * (w - 0.5) + q * math.cos(a) * (0.4 + a * 0.33) * -1,
                    y + 7 + math.sin(a) * (0.4 + a * 0.33),
                    z + 8.5 - a * 0.12,
                    0.95,
                )
                for a in t
            ],
            n=2,
        )


def column(cx, w, y0, y1, z):
    b, A, B = s.win(cx - w, y0, cx + w, y1)
    v = (A - cx) / w
    a = np.arcsin(np.clip(v, -1, 1))
    s.put(
        b,
        (z + np.sqrt(np.clip(1 - v * v, 0, 1)) * w * 0.8 - 2.3 * np.abs(np.cos(a * 4.5)) ** 0.5).astype(
            np.float32
        ),
        np.abs(v) <= 1,
    )
    for yy in (y0, y1 - 5):
        s.band(cx, w + 1.6, yy, yy + 4, z, 1)


def tubes(c, k=BARK):
    return s.tube(c, k, n=18)


rng = np.random.default_rng(4)


def spray(x, y, n, spread, z, l=8):
    for i in range(n):
        a = rng.uniform(0, math.tau)
        q = rng.uniform(0, spread)
        s.leaf(
            x + math.cos(a) * q,
            y + math.sin(a) * q * 0.8,
            a + rng.uniform(-0.6, 0.6),
            rng.uniform(0.7, 1.15) * l,
            l * 0.27,
            z + rng.uniform(0, 3),
        )


# a carved vine fills the arch between the castles and the guardian
for m in (0, 1):
    t = np.linspace(0.36, 0.93, 60)
    a_ = np.array(bez((3, 196), (60, 96), (190, 62), (300, 62), 200))
    q = a_[(t * 199).astype(int)]
    v = [(mir(m, x), y + 9 + math.sin(i * 0.42) * 4.2, 4.5, 1.7 - i * 0.012) for i, (x, y) in enumerate(q)]
    tubes(v[::3])
    for i in range(3, 58, 5):
        x, y, z, r = v[i]
        up = -1 if math.cos(i * 0.42) > 0 else 1
        g = 1 if not m else -1
        s.leaf(x, y, (-0.9 * up if not m else math.pi + 0.9 * up), 11, 3.4, 5.5)
        s.ball(x + g * 3, y + up * 5, 5, 1.7)
        s.ball(x + g * 5.4, y + up * 6, 5, 1.5)
        s.ball(x + g * 4.2, y + up * 8, 5.6, 1.5)
castle(0)
castle(1)
shield(20, 229, 17, 21, 13, ("dragon", 20, 227, 25, 1.7))
shield(580, 229, 17, 21, 13, ("griffin", 580, 227, 25, 1.7))
rosette(48, 222, 9, 11)
rosette(552, 222, 9, 11)
EY = {}
# ---- left: a dragon wound round a fluted column
capital(23, 254, 13, 6)
column(23, 12.5, 265, 738, 3)


def coil(cx, amp, y0, y1, turns, ph, r, zc, za, n=60):
    out = []
    for i in range(n + 1):
        t = i / n
        a = ph + t * turns * math.tau
        out.append((cx + math.sin(a) * amp, y0 + (y1 - y0) * t, zc + math.cos(a) * za, r(t)))
    return out


def spikes(path, step, h, side, skip=0):  # a crest on the lit side of the curve
    L = 0
    nxt = skip
    for a, b in zip(path, path[1:]):
        L += math.dist(a[:3], b[:3])
        if L > nxt and b[2] > 8 and b[3] > 1.3:
            nxt = L + step * (0.5 + b[3] * 0.09)
            tx, ty = b[0] - a[0], b[1] - a[1]
            l = math.hypot(tx, ty) + 1e-6
            nx, ny = -ty / l * side, tx / l * side
            r = b[3]
            hh = h * (0.22 + r * 0.075)
            q = 0.72
            if 40 < b[0] + nx * (r * q + hh) + tx / l * hh * 0.9 < 120 and b[1] > 300 and b[0] > 30:
                hh = max(0.6, min(hh, 50.5 - b[0] - nx * r * q))  # keep off the row numbers
            s.tube(
                [
                    (b[0] + nx * r * q, b[1] + ny * r * q, b[2] + r * 0.62, r * 0.2 + 0.35),
                    (
                        b[0] + nx * (r * q + hh * 0.6) + tx / l * hh * 0.3,
                        b[1] + ny * (r * q + hh * 0.6) + ty / l * hh * 0.3,
                        b[2] + r * 0.75,
                        r * 0.12 + 0.2,
                    ),
                    (
                        b[0] + nx * (r * q + hh) + tx / l * hh * 0.9,
                        b[1] + ny * (r * q + hh) + ty / l * hh * 0.9,
                        b[2] + r * 0.7,
                        0.08,
                    ),
                ],
                n=6,
            )


def leg(p, kn, ft, r, toes, z):
    s.tube(
        [(*p, z, r * 1.5), (*[(a + b) / 2 for a, b in zip(p, kn)], z + 2, r * 1.35), (*kn, z + 3, r)],
        SCALE,
        n=12,
    )
    s.tube(
        [(*kn, z + 3, r), (*[(a + b) / 2 for a, b in zip(kn, ft)], z + 3, r * 0.72), (*ft, z + 2, r * 0.85)],
        SCALE,
        n=12,
    )
    for a in toes:
        q = lambda l, dz, rr: (ft[0] + math.cos(a) * l, ft[1] + math.sin(a) * l, z + dz, rr)
        s.tube([q(0, 2.5, r * 0.5), q(r * 1.3, 4, r * 0.5), q(r * 2.4, 3, r * 0.38)], n=8)
        s.tube([q(r * 2.3, 3, r * 0.34), q(r * 3.1, 2.6, r * 0.24), q(r * 3.9, 0, 0.06)], n=8)


def pillar(m):
    f = lambda x: mir(m, x)
    sg = -1 if m else 1
    neck = [(18, 352, 20, 10.5), (9, 337, 21, 8.6), (8, 320, 22, 7), (17, 308, 23, 6), (24, 303, 24, 5.4)]
    B = [(f(x), y, z, r) for x, y, z, r in neck[::-1]]
    body = coil(
        23,
        16,
        366,
        726,
        2.35,
        -0.35,
        lambda t: (11.8 * (1 - t) ** 0.72 + 1.2) if t < 0.93 else 1.9 * (1 - (t - 0.93) / 0.075) + 0.1,
        11,
        9.5,
    )
    B += [(f(x), y, z, r) for x, y, z, r in body[1:]]
    p = s.tube(B, SCALE, n=8)
    spikes(p, 5.5, 7, 1 if m else -1, 10)
    e = p[-1]
    s.plate([(f(23 + a), b) for a, b in ((13, 716), (22, 728), (12, 744), (6, 730))], 15, 2, 2.5)
    leg(
        (f(26), 374),
        (f(40), 384),
        (f(34), 398),
        3,
        [(1.2 if not m else math.pi - 1.2) + q for q in (-0.6, 0, 0.6)],
        20,
    )
    leg(
        (f(10), 470),
        (f(-2), 482),
        (f(8), 496),
        3.2,
        [(0.9 if not m else math.pi - 0.9) + q for q in (-0.6, 0, 0.6)],
        18,
    )


heads = []
pillar(0)
# ---- right: the same dragon on an old twisted tree
for k in range(3):
    s.tube(
        [
            (
                577 + math.sin(y * 0.021 + k * 2.1) * 8,
                y,
                3 + math.cos(y * 0.021 + k * 2.1) * 5,
                6.5 + 0.8 * math.sin(y * 0.05 + k),
            )
            for y in range(262, 752, 14)
        ],
        BARK,
        n=6,
    )
pillar(1)
for c in (
    [(580, 300, 8, 4), (592, 286, 9, 3), (600, 270, 9, 2.2), (597, 254, 10, 1.2)],
    [(570, 290, 9, 3.6), (558, 276, 11, 2.6), (556, 262, 12, 1.8), (562, 252, 12, 1)],
    [(578, 520, 9, 4), (594, 508, 10, 2.8), (604, 490, 9, 1.6), (602, 478, 8, 0.6)],
    [(572, 600, 9, 3.8), (590, 588, 9, 2.6), (603, 592, 8, 1.2), (607, 602, 8, 0.4)],
):
    s.tube(c, BARK)
spray(601, 476, 9, 6, 12)
spray(606, 600, 7, 5, 11, 7)
spray(598, 262, 8, 5, 13, 7)
spray(3, 560, 5, 3, 10, 7)


# ---- the stone course at the foot, with roots over it
def blocks(x0, x1, y0, y1, z, ws):
    x = x0
    i = 0
    while x < x1 - 1:
        w = min(ws[i % len(ws)], x1 - x)
        zz = z + rng.uniform(-0.8, 0.9)
        s.plate(
            [(x + 0.5, y0 + 0.5), (x + w - 0.5, y0 + 0.5), (x + w - 0.5, y1 - 0.5), (x + 0.5, y1 - 0.5)],
            zz,
            1.8,
            2.2,
        )
        x += w
        i += 1


s.plate([(-6, 762), (606, 762), (606, 834), (-6, 834)], 0, 1.5, 1.5)
blocks(52, 548, 764, 786, 7, [46, 38, 52, 34, 44])
blocks(52, 548, 786, 808, 8, [30, 50, 40, 46, 36])
b, A, B_ = s.win(50, 810, 550, 828)
s.put(b, np.full_like(A, 6.0), np.ones_like(A, bool))
s.put(
    b,
    (6 + 3 * np.sqrt(np.clip(1 - ((np.abs(B_ - 819) - 8) / 1.4) ** 2, 0, 1))).astype(np.float32),
    np.abs(np.abs(B_ - 819) - 8) < 1.4,
)
for k in range(3):
    s.tube(
        [
            (
                x,
                819 + math.sin(x * 0.105 + k * math.tau / 3) * 5,
                8.5 + 1.4 * math.cos(2 * (x * 0.105 + k * math.tau / 3)),
                1.5,
            )
            for x in np.arange(53, 547, 3.0)
        ],
        n=3,
    )
for m in (0, 1):
    f = lambda x: mir(m, x)
    q = lambda a, b, c, d, z, bv=2, r=2.4: s.plate([(f(a), b), (f(c), b), (f(c), d), (f(a), d)], z, bv, r)
    q(-9, 740, 58, 752, 13)
    q(-5, 752, 54, 758, 11)
    q(-6, 758, 55, 818, 8, 2, 2)
    q(-11, 818, 62, 833, 12, 3, 3)
    for i in range(6):
        q(-3 + i * 9.6, 820.5, 3.6 + i * 9.6, 830, 15, 1, 1)
    shield(f(24.5), 788, 17, 22, 13, ("griffin" if not m else "dragon", f(24.5), 786, 26, 1.8))
shield(158, 788, 15, 19, 14, None, 1)
shield(442, 788, 15, 19, 14, ("dragon", 442, 786, 22, 1.6))
rosette(300, 787, 14, 14)
for c in (
    [
        (560, 742, 12, 7),
        (528, 752, 17, 6.5),
        (496, 770, 19, 5.6),
        (470, 764, 20, 4.6),
        (420, 776, 19, 3.8),
        (384, 798, 17, 3),
        (350, 792, 15, 2),
        (326, 802, 12, 0.8),
    ],
    [
        (566, 750, 12, 6),
        (530, 772, 18, 5),
        (508, 796, 19, 4),
        (480, 802, 18, 3.2),
        (446, 812, 16, 2),
        (428, 808, 13, 0.6),
    ],
    [(510, 768, 18, 3.6), (492, 752, 17, 3), (462, 757, 16, 2.2), (436, 752, 14, 0.8)],
    [
        (40, 744, 14, 6.5),
        (70, 756, 17, 5.6),
        (104, 752, 18, 4.8),
        (126, 770, 18, 4),
        (186, 776, 17, 3.4),
        (214, 798, 16, 2.6),
        (246, 794, 14, 1.7),
        (268, 804, 12, 0.5),
    ],
    [(66, 758, 16, 4), (84, 780, 17, 3.4), (110, 800, 16, 2.6), (132, 812, 14, 1.4), (146, 809, 12, 0.4)],
):
    s.tube(c, BARK, n=20)
spray(218, 790, 6, 5, 17, 7)
spray(376, 790, 6, 5, 18, 7)
spray(96, 766, 5, 4, 19, 7)
spray(508, 778, 6, 5, 21, 7)
# ---- the guardian over the arch
bd = [
    (424, 118, 14, 1.2),
    (438, 104, 16, 2.4),
    (430, 88, 18, 4),
    (408, 82, 18, 5.6),
    (384, 86, 18, 7.6),
    (356, 82, 19, 10.5),
    (326, 70, 20, 13.5),
    (296, 64, 21, 14.5),
    (268, 66, 21, 12.5),
    (246, 74, 21, 9.6),
    (228, 70, 22, 8),
    (217, 56, 23, 7),
    (206, 48, 24, 6.4),
]
p = s.tube(bd, SCALE, n=26)
spikes(p[::-1], 6.5, 8, -1, 4)
s.wing(
    (292, 60),
    (262, 20),
    (232, -6),
    [(158, 2, 0.12), (170, 34, 0.10), (204, 56, 0.05)],
    10,
    (250, 70),
    r=2.4,
    sag=4,
)
s.plate([(424, 116), (434, 126), (426, 140), (416, 127)], 14, 2, 2.5)
leg((344, 80), (362, 92), (352, 106), 4, [1.1, 1.7, 2.3], 20)
leg((272, 74), (258, 92), (268, 106), 3.8, [0.7, 1.3, 1.9], 22)
leg((318, 82), (330, 98), (318, 110), 3.8, [1.1, 1.7, 2.3], 19)
# castle tower the guardian is curled round
s.tower(300, 10, 26, 64, 8, 24, [(0, 40, 1.7, 3.6)], flag=False)
s.Z[hole & ~(s.Z > 12)] = -1e3
inner = hole & (Y > 246)
s.Z[inner] = -1e3
s.Z[(X > 47) & (X < 553) & (Y > 248.5) & (Y < 266.8)] = 6.5
s.KD[(X > 47) & (X < 553) & (Y > 248.5) & (Y < 266.8)] = 0
LV = []
r2 = np.random.default_rng(11)


def ivy(c, z, r, gap=6.5, size=8, kind=0):
    p = s.tube([(x, y, z, r * (1 - 0.6 * i / len(c))) for i, (x, y) in enumerate(c)], BARK, n=14)
    L = 0
    nxt = 3
    side = 1
    for a, b in zip(p, p[1:]):
        L += math.dist(a[:2], b[:2])
        if L > nxt:
            nxt = L + gap * r2.uniform(0.6, 1.3)
            side = -side
            t = math.atan2(b[1] - a[1], b[0] - a[0]) + side * r2.uniform(0.7, 1.6)
            LV.append(
                [
                    round(float(b[0] + math.cos(t) * 1.5), 1),
                    round(float(b[1] + math.sin(t) * 1.5), 1),
                    round(float(t), 2),
                    round(float(size * r2.uniform(0.7, 1.25)), 1),
                    int(r2.integers(0, 4)),
                ]
            )


ivy(
    [
        (-6, 836),
        (2, 812),
        (-4, 780),
        (8, 752),
        (2, 722),
        (14, 700),
        (4, 672),
        (12, 648),
        (2, 622),
        (9, 600),
        (4, 580),
    ],
    22,
    1.5,
)
ivy([(8, 752), (26, 742), (44, 752), (60, 742), (84, 757), (110, 750), (140, 761), (168, 756)], 23, 1.3)
ivy([(12, 648), (30, 640), (42, 622), (40, 600)], 22, 1.1)
ivy([(2, 812), (30, 822), (58, 812), (80, 826), (104, 820)], 22, 1.2)
ivy([(604, 214), (596, 190), (606, 166), (594, 146), (602, 124), (592, 104), (600, 84)], 22, 1.4)
ivy(
    [
        (596, 190),
        (578, 180),
        (560, 186),
        (546, 172),
        (530, 152),
        (512, 140),
        (492, 124),
        (470, 116),
        (452, 106),
    ],
    22,
    1.3,
    6,
)
ivy([(606, 166), (612, 196), (604, 232), (612, 262), (606, 292)], 22, 1.1)
ivy([(530, 152), (536, 128), (526, 108)], 22, 1)
ivy(
    [
        (500, 838),
        (520, 818),
        (548, 826),
        (570, 806),
        (596, 816),
        (610, 790),
        (602, 764),
        (610, 742),
        (602, 716),
    ],
    24,
    1.4,
)
ivy([(570, 806), (552, 786), (530, 794)], 24, 1)
ivy([(118, 118), (136, 112), (158, 108), (176, 99)], 20, 1.1)
EY["leaves"] = LV
EY["lit"] = [w for w in s.lit]


def part(name, box, edge, build, pivot):
    global s
    keep = s
    s = Relief(*box, Kq)
    info = build() or {}
    im = shade(s, None, hash_(name), edge=edge, moss=0.35)
    save(im, OUT / Kq, name + ".webp", 86)
    EY.setdefault("parts", {})[name] = dict(
        box=box, pivot=pivot, **{k: [round(float(q), 1) for q in v] for k, v in info.items()}
    )
    s = keep


hash_ = lambda n: sum(map(ord, n))
OUT = min(2.1, Kq)
for m in (0, 1):
    f = lambda x: mir(m, x)
    sg = -1 if m else 1
    bx = lambda a, b, c, d: (min(f(a), f(c)), b, max(f(a), f(c)), d)

    def hd():
        s.tube(
            [(f(11), 317, 22, 6.5), (f(16), 309, 23, 6.2), (f(22), 304, 24, 5.8), (f(27), 303, 24, 5.6)],
            SCALE,
            s0=3,
        )
        return s.head(f(29), 303.5, 0.16 if not m else math.pi - 0.16, 14.5, sg, 24, 0.35)

    part("head" + "LR"[m], bx(-2, 276, 60, 332), 18, hd, (f(17), 309))

    def wg():
        s.wing(
            (f(15), 364),
            (f(-2), 338),
            (f(-12), 312),
            [(f(-19), 388, 0.10 * sg), (f(-9), 424, 0.08 * sg), (f(5), 444, 0.05 * sg)],
            22,
            (f(22), 398),
            r=1.9,
            sag=2.8,
        )

    part("wing" + "LR"[m], bx(-23, 300, 32, 452), 16, wg, (f(15), 366))


def hd():
    s.tube([(222, 63, 23, 7), (214, 53, 23.5, 6.9), (206, 47, 24, 6.6), (199, 46, 24, 6.2)], SCALE, s0=2)
    return s.head(196, 47, 2.72, 19, -1, 24, 0.5)


part("headT", (150, 8, 236, 100), 18, hd, (214, 54))


def wg():
    s.wing(
        (322, 62),
        (346, 18),
        (382, -7),
        [(470, 6, -0.10), (458, 44, -0.08), (424, 72, -0.05)],
        26,
        (376, 78),
        r=2.8,
        sag=4.5,
    )


part("wingT", (308, -14, 478, 92), 18, wg, (324, 64))


# ivy leaves
def ivyleaf(v):
    Q = Relief(-8, -8, 8, 8, Kq * 2)
    x, y = Q.grid()
    a = np.arctan2(y, x + 3.5)
    r = np.hypot(x + 3.5, y)
    A = (
        [(0, 10.2, 0.42), (0.95, 7.4, 0.36), (-0.95, 7.4, 0.36), (2.0, 5, 0.45), (-2.0, 5, 0.45)]
        if v != 2
        else [(0, 10.4, 0.6), (1.2, 6.2, 0.55), (-1.2, 6.2, 0.55), (2.1, 4, 0.5), (-2.1, 4, 0.5)]
    )
    T = [
        (-3.1416, 2.2),
        (-2.6, 4.6),
        (-2.05, 6.6),
        (-1.5, 5.4),
        (-0.92, 8.3),
        (-0.46, 6.3),
        (0, 10.4),
        (0.46, 6.3),
        (0.92, 8.3),
        (1.5, 5.4),
        (2.05, 6.6),
        (2.6, 4.6),
        (3.1416, 2.2),
    ]
    k_ = [1, 1.05, 0.92, 1][v]
    lim = np.interp(a * k_, [t[0] for t in T], [t[1] for t in T])
    lim = lim * (1 + 0.05 * np.cos(a * 3))
    A = [(0, 10, 0.4), (0.92, 8, 0.4), (-0.92, 8, 0.4), (2.05, 6, 0.4), (-2.05, 6, 0.4)]
    q = r / lim
    m = q < 1
    vein = np.max([np.exp(-(((a - c) * r / 0.32) ** 2)) * (np.cos(a - c) > 0) for c, l, w in A], 0)
    z = (
        1.6 * np.sqrt(np.clip(1 - q**3, 0, 1))
        + 0.7 * np.cos(a * 5) * np.clip(r / 8, 0, 1)
        - 0.55 * vein
        + 0.12 * x * (v - 1) * 0.5
    )
    Q.Z[m] = z[m]
    F = ndimage.gaussian_filter(np.where(m, Q.Z, 0), 1.5)
    gy, gx = np.gradient(F, 1 / Q.k)
    n = 1 / np.sqrt(1 + gx * gx + gy * gy)
    d = np.clip((-gx * -0.46 + gy * 0.62 + 0.64) * n, 0, 1.3)
    hi = np.clip((gx * 0.25 + gy * 0.34 + 0.905) * n, 0, 1) ** 30
    col = np.array([[0.20, 0.40, 0.13], [0.28, 0.46, 0.12], [0.13, 0.31, 0.14], [0.46, 0.36, 0.10]][v])
    c = col * (d * 1.15 + 0.18)[..., None] * (1 + 0.35 * vein[..., None]) + hi[..., None] * 0.16
    c *= (0.8 + 0.25 * np.clip(q, 0, 1))[..., None]
    return save(
        np.dstack([np.clip(c, 0, 1) ** 0.9, m.astype(float)]).astype(np.float32), 64 / (16 * Kq * 2), None
    )


sheet = Image.new("RGBA", (256, 64))
[sheet.paste(ivyleaf(v), (v * 64, 0)) for v in range(4)]
sheet.save(PICTURES / "leaves.webp", quality=88, method=6)


def calm(q):  # smoother wood where letters and numbers are cut
    X, Y = q.grid()
    m = ((X > 58) & (X < 542) & (Y > 247) & (Y < 268)) | ((X > 47) & (X < 60) & (Y > 268) & (Y < 750))
    return ndimage.gaussian_filter(m.astype(np.float32), 1.2 * Kq)


img = shade(
    s,
    None,
    3,
    calm=calm,
    horizontal=lambda X, Y: (Y > 742) | ((Y > 244) & (Y < 269) & (X > 56) & (X < 544)),
    edge=-4,
)
save(img, OUT / Kq, "frame.webp", 84)
EY["box"] = [X0, Y0, X1, Y1]
(PICTURES / "frame.json").write_text(json.dumps(EY, separators=(",", ":")) + "\n")
