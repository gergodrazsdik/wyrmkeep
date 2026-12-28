# SPDX-License-Identifier: GPL-3.0-or-later
# /// script
# requires-python = ">=3.12"
# dependencies = ["numba==0.68.1", "numpy==2.5.3", "pillow==13.0.0", "scipy==1.18.1", "shapely==2.2.0"]
# ///
"""Carve the gothic tombstone and the crowned wraith. `just carving` runs this."""

import numpy as np, math, sys
import relief as R
from relief import *
from relief import _shadow
from PIL import Image, ImageDraw

K = 6.0
T = math.tau


def noise2(s, a, b, sd, o=4):
    return fbm(s.h, s.w, a * s.k, b * s.k, sd, o)


def light(F, k, L=(-0.46, -0.62, 0.64)):
    gy, gx = np.gradient(F, 1 / k)
    nz = 1 / np.sqrt(1 + gx * gx + gy * gy)
    nx, ny = -gx * nz, -gy * nz
    L = np.array(L) / np.linalg.norm(L)
    return nx, ny, nz, nx * L[0] + ny * L[1] + nz * L[2]


def arch(cx, hw, h, sp, foot, n=40):  # a pointed arch, standing on its feet
    r = (h * h + hw * hw) / (2 * hw)
    a1 = math.asin(h / r)
    L = [(cx - hw + r - r * math.cos(t), sp - r * math.sin(t)) for t in np.linspace(0, a1, n)]
    return [(cx - hw, foot)] + L + [(2 * cx - x, y) for x, y in L[::-1]] + [(cx + hw, foot)]


def tomb():
    s = Relief(0, 0, 100, 100, K)
    X, Y = s.grid()
    A = slice(None), slice(None)
    rng = np.random.default_rng(3)
    outer = s.mask(arch(50, 34, 37, 46, 88))
    inn = s.mask(arch(50, 22, 31, 48, 88))
    d = ndimage.distance_transform_edt(~inn) / K
    od = ndimage.distance_transform_edt(outer) / K
    s.put(A, (1.2 + 0.6 * np.cos((X - 50) * 0.07)).astype(np.float32), inn)
    roll = lambda c, r, h: h * np.sqrt(np.clip(1 - ((d - c) / r) ** 2, 0, 1))
    prof = np.where(
        d < 6.4, 6 + roll(1.1, 1.15, 2.6) + roll(3.5, 1.1, 2.4) - 1.2 * np.exp(-(((d - 5.4) / 0.7) ** 2)), 7.0
    ) + roll(6.6, 0.7, 1.2)
    prof = prof * np.clip(od / 1.1, 0.3, 1) ** 0.4 + np.where(
        od < 2.2, 2.2 * np.sqrt(np.clip(1 - ((od - 1.1) / 1.15) ** 2, 0, 1)), 0
    )
    s.put(A, prof.astype(np.float32), outer & ~inn & (Y < 88))
    P = lambda c, k=NONE, n=14: s.tube(c, k, n=n)
    # scrolls in the arch, a fan of tracery in its head
    for m in (-1, 1):
        f = lambda x: 50 + m * x
        for i, t in enumerate(np.linspace(0.12, 0.86, 5)):
            q = arch(50, 30.2, 34.5, 46, 46, 60)[1:61]
            x, y = q[int(t * 59)]
            x = 50 + m * (50 - x)
            g = 1 if i % 2 else -1
            a = [
                (
                    x + math.cos(u * m) * (2.9 - u * 0.42) * m,
                    y + math.sin(u) * (2.9 - u * 0.42) * g,
                    9.2 - u * 0.1,
                    0.62,
                )
                for u in np.linspace(0, 5.2, 18)
            ]
            P(a, n=3)
            s.leaf(x, y, g * 1.1 * m + (0 if m > 0 else math.pi), 3.4, 1.1, 8)
        P([(f(22), 46, 3, 1), (f(17), 35.5, 4, 1), (f(11), 29.5, 4, 1)])
        P([(f(0), 46, 3.4, 1), (f(5), 36, 4, 1), (f(11), 29.5, 4, 1)])
        P([(f(11), 29.5, 4, 1), (f(7), 25, 4, 0.95), (f(0), 19.6, 4, 0.95)])
        for c in (
            [
                (f(20.5), 43, 3, 0.7),
                (f(16), 42.5, 3.4, 0.7),
                (f(14.6), 39, 3.4, 0.62),
                (f(16.4), 37, 3.2, 0.4),
            ],
            [(f(1.5), 43, 3, 0.7), (f(6), 42.5, 3.4, 0.7), (f(7.4), 39, 3.4, 0.62), (f(5.6), 37, 3.2, 0.4)],
            [
                (f(11), 30, 3.4, 0.7),
                (f(9.4), 34, 3.4, 0.7),
                (f(11), 37.5, 3.2, 0.6),
                (f(12.6), 34, 3.4, 0.7),
                (f(11), 30, 3.4, 0.7),
            ],
        ):
            P(c)
        s.ball(f(14.6), 39, 3.2, 1)
        s.ball(f(7.4), 39, 3.2, 1)
    for i in range(3):
        a = -math.pi / 2 + i * T / 3
        cx, cy = 50 + math.cos(a) * 2.9, 29 + math.sin(a) * 2.9
        P([(cx + math.cos(u) * 2.7, cy + math.sin(u) * 2.7, 3.6, 0.75) for u in np.linspace(0, T, 16)], n=3)
    P([(50 + math.cos(u) * 6.6, 29 + math.sin(u) * 6.6, 3.6, 0.8) for u in np.linspace(0, T, 26)], n=3)
    s.ball(50, 29, 4, 1.1)
    # clustered shafts with vines, capitals, bases, and a crocketed pinnacle over each
    for m in (-1, 1):
        f = lambda x: 50 + m * x
        for dx in (-3.4, 0, 3.4):
            P([(f(30 + dx), 45, 7, 1.9 + (dx == 0) * 0.5), (f(30 + dx), 85, 7, 1.9 + (dx == 0) * 0.5)])
        for k in (0, 1):
            v = [
                (
                    f(30 + math.sin(u * 1.05 + k * math.pi) * 4.4),
                    46 + u * 1.95,
                    9.5 + math.cos(u * 1.05 + k * math.pi) * 3,
                    0.75,
                )
                for u in np.linspace(0, 19.5, 60)
            ]
            P(v, BARK, 3)
            for i in range(3, 58, 6):
                s.leaf(v[i][0], v[i][1], rng.uniform(0, T), 3.3, 1.15, 10)
        for y, w, h in ((41, 6.8, 2), (43, 5.8, 2.4), (84, 6, 2), (86, 7.2, 2.4)):
            s.plate([(f(30) - w, y), (f(30) + w, y), (f(30) + w, y + h), (f(30) - w, y + h)], 11, 0.8, 1.4)
        s.plate(
            [(f(30) - 5, 41), (f(30) - 5, 33), (f(30), 29.5), (f(30) + 5, 33), (f(30) + 5, 41)], 8.5, 1, 1.6
        )
        s.pit(f(30), 36.8, 1.7, 3, 2.2, True)
        s.patch(
            lambda u, v: (
                f(30) + (v * 2 - 1) * 3.7 * (1 - u) ** 1.05,
                31.5 - u * 21,
                9 + 2.6 * (1 - u) * math.sqrt(max(0, 1 - (v * 2 - 1) ** 2)),
            ),
            20,
            10,
        )
        for i in range(4):
            u = 0.12 + i * 0.2
            for e in (-1, 1):
                x = f(30) + e * 3.7 * (1 - u)
                y = 31.5 - u * 21
                P(
                    [(x, y, 10, 0.75), (x + e * 1.4, y - 0.5, 10.4, 0.7), (x + e * 1.7, y - 1.9, 10, 0.35)],
                    n=6,
                )
        s.ball(f(30), 10.2, 10, 1.15)
        P([(f(30), 10, 10, 0.6), (f(30), 6.6, 10, 0.25)])
    # keystone and a trefoil finial
    s.plate([(46.6, 8.4), (53.4, 8.4), (52, 18.4), (48, 18.4)], 10.5, 1, 1.6)
    P([(50, 9, 11, 1.2), (50, 4, 11, 0.9)])
    for a in (-math.pi / 2, -math.pi * 1.02, 0.06):
        s.ball(50 + math.cos(a) * 2.3, 4.2 + math.sin(a) * 2.3, 11, 1.35)
    for t in (0.33, 0.62):
        for m in (-1, 1):
            q = arch(50, 28, 34, 46, 46, 60)[1:61]
            x, y = q[int(t * 59)]
            x2, y2 = q[int(t * 59) + 1]
            l = math.hypot(x2 - x, y2 - y)
            tx, ty = (x2 - x) / l, (y2 - y) / l
            nx, ny = -ty, tx
            pts = [
                (x + nx * a + tx * b, y + ny * a + ty * b)
                for a, b in ((-6.8, -1.4), (6.6, -1.1), (6.6, 1.1), (-6.8, 1.4))
            ]
            s.plate([(50 - m * (px - 50) if m > 0 else px, py) for px, py in pts], 9.4, 0.7, 1.4)
    # steps
    s.plate([(12, 88), (88, 88), (88, 92.5), (12, 92.5)], 13, 0.8, 1.5)
    s.plate([(7, 92), (93, 92), (94, 98.5), (6, 98.5)], 16, 1, 1.8)
    Z = s.Z
    on = Z > -500
    ed = ndimage.distance_transform_edt(on) / K
    F = np.where(on, Z, 0)
    chip = np.clip((noise2(s, 6, 6, 5, 3) - 0.56) * 8, 0, 1)
    flat = ndimage.gaussian_filter((inn & (Z < 2.5)).astype(np.float32), 2)
    F = (
        F
        - (F - ndimage.gaussian_filter(F, 0.8 * K)) * chip * 0.8
        + ((noise2(s, 3, 3, 8) - 0.5) * 1.0 + (noise2(s, 0.9, 0.9, 9, 2) - 0.5) * 0.45) * (1 - 0.72 * flat)
    )
    c = np.abs(noise2(s, 26, 20, 12) - 0.5)
    g = np.clip((noise2(s, 40, 40, 13, 2) - 0.5) * 7, 0, 1)
    crack = np.clip(1 - c / (0.003 + 0.010 * g), 0, 1) * g
    F -= crack * 1.4
    on &= ~((ed < 1.0) & (noise2(s, 3.5, 3.5, 17, 2) > 0.60))
    F = np.where(on, F, 0)
    F = ndimage.gaussian_filter(F, 0.8)
    nx, ny, nz, dif = light(F, K)
    sh = ndimage.gaussian_filter(
        _shadow(np.where(on, F, -1e3).astype(np.float32), K, -0.46, -0.62, 0.6, 30), 1.3
    )
    ao = np.ones_like(F)
    for r, a in ((0.7, 0.42), (2, 0.2), (6, 0.085)):
        ao *= np.exp(-np.clip(ndimage.gaussian_filter(F, r * K) - F, 0, None) * a)
    lum = (np.clip(dif, 0, 1) * (0.24 + 0.76 * sh) * 1.05 + 0.24 * np.clip(nz, 0, 1) + 0.05) * ao
    al = 0.78 + 0.45 * noise2(s, 3, 3, 20, 3) + 0.3 * (noise2(s, 14, 14, 21) - 0.5)
    base = np.stack([0.40 * al, 0.44 * al, 0.485 * al], -1)
    pan = (inn & (Z < 2.5)).astype(np.float32)
    pan = ndimage.gaussian_filter(pan, 2)[..., None]
    base = base * (
        1
        + (0.30 - 0.75 * np.clip((Y - 62) / 30, 0, 1) - 0.35 * np.clip((46 - Y) / 20, 0, 1))[..., None] * pan
    )
    q = np.clip((noise2(s, 9, 9, 22) - 0.56) * 7, 0, 1) * np.clip(nz * 1.2 - 0.2, 0, 1)
    base = base * (1 - 0.4 * q[..., None]) + np.array([0.44, 0.45, 0.34]) * 0.4 * q[..., None]
    m = np.clip((Y - 76) / 26 + (noise2(s, 6, 6, 24) - 0.5) * 2.4, 0, 1) * np.clip(
        0.6 - ny * 0.9, 0, 1
    ) + np.clip((noise2(s, 9, 9, 25) - 0.57) * 7, 0, 1) * np.clip(-ny * 1.8 - 0.25, 0, 1)
    m = np.clip(m, 0, 0.8)[..., None]
    base = (
        base * (1 - m)
        + np.array([0.17, 0.27, 0.13]) * (0.6 + 0.9 * noise2(s, 0.9, 0.9, 26, 2))[..., None] * m
    )
    c = np.clip(base * lum[..., None] * 1.22, 0, 1) ** (1 / 1.22)
    a = on.astype(np.float32)
    # bramble and small blue flowers at the foot
    q = 2
    G = Image.new("RGBA", (s.w * q, s.h * q))
    D = ImageDraw.Draw(G)
    S = K * q
    for i in range(46):
        x = rng.uniform(14, 86)
        e = abs(x - 50) / 36
        y = 89.5 + rng.uniform(-1, 2)
        l = rng.uniform(3, 7) + 9 * max(0, e - 0.45) * rng.uniform(0.3, 1)
        a0 = -math.pi / 2 + rng.uniform(-0.6, 0.6) + (x - 50) * 0.012
        p = [(x, y)]
        for k in range(8):
            a0 += rng.uniform(-0.22, 0.22)
            p.append((p[-1][0] + math.cos(a0) * l / 8, p[-1][1] + math.sin(a0) * l / 8))
        D.line([(u * S, w * S) for u, w in p], fill=(34, 46, 30, 255), width=int(0.34 * S))
        for k in range(2, 9):
            u, w = p[k]
            b = a0 + rng.choice((-1, 1)) * rng.uniform(0.5, 1.3)
            L = rng.uniform(1.3, 2.5)
            v = rng.uniform(0.6, 1.35)
            co = (int(48 * v), int(84 * v), int(58 * v), 255)
            D.polygon(
                [
                    (
                        S * (u + math.cos(b) * L * t - math.sin(b) * h),
                        S * (w + math.sin(b) * L * t + math.cos(b) * h),
                    )
                    for t, h in ((0, 0), (0.45, 0.55), (1, 0), (0.45, -0.55))
                ],
                fill=co,
            )
        if rng.random() < 0.6:
            u, w = p[-1]
            v = rng.uniform(0.75, 1.25)
            for k in range(5):
                b = k * T / 5
                D.ellipse(
                    [
                        S * (u + math.cos(b) * 0.75 - 0.62),
                        S * (w + math.sin(b) * 0.75 - 0.62),
                        S * (u + math.cos(b) * 0.75 + 0.62),
                        S * (w + math.sin(b) * 0.75 + 0.62),
                    ],
                    fill=(int(92 * v), int(116 * v), int(190 * v), 255),
                )
            D.ellipse(
                [S * (u - 0.35), S * (w - 0.35), S * (u + 0.35), S * (w + 0.35)], fill=(236, 226, 170, 255)
            )
    gr = np.array(G.resize((s.w, s.h), Image.LANCZOS)).astype(np.float32) / 255
    ga = gr[..., 3:]
    img = np.dstack([c * (1 - ga) + gr[..., :3] * ga, np.maximum(a[..., None], ga)]).astype(np.float32)
    return save(img, 240 / s.w, "stone.webp", 88)


@njit(cache=True)
def lic(N, VX, VY, n, st):
    h, w = N.shape
    O = np.zeros((h, w), np.float32)
    for j in range(h):
        for i in range(w):
            t = 0.0
            c = 0.0
            for sg in (-1.0, 1.0):
                x = float(i)
                y = float(j)
                for q in range(n):
                    a = int(y)
                    b = int(x)
                    if a < 0 or b < 0 or a >= h or b >= w:
                        break
                    g = 1 - q / n
                    t += N[a, b] * g
                    c += g
                    x += sg * st * VX[a, b]
                    y += sg * st * VY[a, b]
            O[j, i] = t / max(c, 1e-6)
    return O


def wraith():
    s = Relief(0, 0, 100, 100, K)
    X, Y = s.grid()
    rng = np.random.default_rng(21)
    low = np.clip((Y - 44) / 50, 0, 1)
    wx = X + (noise2(s, 15, 15, 40) - 0.5) * (7 + 26 * low) + (noise2(s, 5, 6, 41) - 0.5) * (3 + 9 * low)
    wy = Y + (noise2(s, 15, 15, 42) - 0.5) * (6 + 12 * low) + (noise2(s, 5, 5, 43) - 0.5) * 4
    arm = np.clip(np.minimum(X - 24, 78 - X) / 8, 0.12, 1)
    wx = X + (wx - X) * arm
    wy = Y + (wy - Y) * arm
    H = np.zeros_like(X)
    VX = np.full_like(X, 0.02)
    VY = np.full_like(X, 0.05)

    def limb(P, add=1.0, sq=1.0):  # a swollen limb: height, and the way its smoke runs
        nonlocal H
        c = s.curve([(x, y, 0, r) for x, y, r in P], 26)
        for p, q in zip(c[:-1], c[1:]):
            dx, dy = q[0] - p[0], q[1] - p[1]
            L = dx * dx + dy * dy + 1e-9
            t = np.clip(((wx - p[0]) * dx + (wy - p[1]) * dy) / L, 0, 1)
            r = p[3] + (q[3] - p[3]) * t
            d = ((wx - p[0] - dx * t) ** 2 + (wy - p[1] - dy * t) ** 2) / (r * r)
            g = np.exp(-d * 1.1)
            l = math.sqrt(L)
            VX[...] += g * g * dx / l
            VY[...] += g * g * dy / l
            H = np.maximum(H, add * r * np.sqrt(np.clip(1 - d, 0, 1)))

    limb([(36, 33, 10), (47, 28, 12), (60, 28, 12), (68, 34, 9)])
    limb([(50, 34, 13), (51, 46, 11.5), (50, 58, 9.5), (54, 72, 9), (60, 84, 7.5), (52, 98, 4)])
    limb([(41, 38, 8), (40, 54, 6), (44, 68, 6.5), (38, 82, 6), (27, 94, 3.5)])
    limb([(61, 38, 8), (62, 52, 6), (60, 66, 6.5), (68, 80, 6), (80, 91, 3.5)])
    limb([(30, 34, 8.5), (20, 44, 6.8), (16, 55, 5.4), (12, 66, 3.6)])
    limb([(72, 34, 8.5), (82, 41, 6), (89, 36, 4.4), (93, 27, 3)])
    l = np.hypot(VX, VY) + 1e-6
    VX /= l
    VY /= l
    VX = ndimage.gaussian_filter(VX, 5)
    VY = ndimage.gaussian_filter(VY, 5)
    l = np.hypot(VX, VY) + 1e-6
    VX = (VX / l).astype(np.float32)
    VY = (VY / l).astype(np.float32)
    wn = ndimage.gaussian_filter(rng.normal(size=X.shape), 1.5).astype(np.float32)
    st1 = lic(wn / wn.std(), VX, VY, 46, 1.0)
    st1 /= st1.std()
    wn = ndimage.gaussian_filter(rng.normal(size=X.shape), 4.5).astype(np.float32)
    st2 = lic(wn / wn.std(), VX, VY, 70, 1.0)
    st2 /= st2.std()
    S = ndimage.gaussian_filter(H, K * 0.7)
    cut = 1.2 + low * 0.7
    A = 1 / (1 + np.exp(-(S + st2 * (0.7 + 1.7 * low) + st1 * (0.25 + 0.5 * low) - cut) * (1.5 - 0.75 * low)))
    A *= np.clip(ndimage.gaussian_filter(H, K * 1.4) * 1.1 - 0.15, 0, 1)
    tear = np.clip((noise2(s, 8, 15, 44) - 0.57) * 6, 0, 1) * np.clip((Y - 60) / 28, 0, 1)
    A *= 1 - 0.75 * tear
    A *= np.clip((99 - Y) / 16, 0, 1) * (1 - 0.35 * low)
    back = (
        np.exp(-(((X - 66) / 20) ** 2 + ((Y - 24) / 15) ** 2) * 1.3)
        * np.clip((noise2(s, 13, 13, 46) - 0.32) * 2.4, 0, 1)
        * 0.62
        + np.exp(-(((X - 30) / 15) ** 2 + ((Y - 27) / 11) ** 2) * 1.4)
        * np.clip((noise2(s, 12, 12, 47) - 0.34) * 2.2, 0, 1)
        * 0.45
    )
    F = S * 1.0 + st2 * 0.62 + st1 * 0.2
    F = ndimage.gaussian_filter(F, 1.3)
    nx, ny, nz, dif = light(F, K, (-0.6, -0.62, 0.42))
    edge = np.clip(1 - S / 7, 0, 1)
    tone = (
        0.05
        + 0.36 * np.clip(dif, 0, 1) ** 1.6
        + 0.16 * np.clip(nx * 0.9 - ny * 0.2, 0, 1) ** 2
        + 0.10 * edge
        + 0.26 * low * edge
    )
    al = A * (0.97 - 0.12 * edge)
    D = np.zeros_like(X)
    LL = D.copy()

    def hand(x, y, a, z, sp):
        for i in range(5):
            b = a + (i - 2) * sp
            q = z * (0.9, 1.2, 1.3, 1.2, 0.8)[i]
            bend = 0.6 * (1 if i > 1 else -1)
            P = [
                (x, y),
                (x + math.cos(b) * q * 0.42, y + math.sin(b) * q * 0.42),
                (x + math.cos(b + bend * 0.3) * q * 0.74, y + math.sin(b + bend * 0.3) * q * 0.74),
                (x + math.cos(b + bend) * q * 1.05, y + math.sin(b + bend) * q * 1.05),
            ]
            c = s.curve([(u, v, 0, 1) for u, v in P], 50)
            for j, (u, v, _, _) in enumerate(c):
                r = (1.35 - 1.15 * j / len(c)) * (1 + 0.22 * math.cos(j / len(c) * math.tau * 2.2))
                g = np.clip((r - np.hypot(X - u, Y - v)) * 2 + 0.5, 0, 1)
                D[...] = np.maximum(D, g)
                LL[...] = np.maximum(LL, g * np.clip(0.5 - ((X - u) + (Y - v)) / r * 0.5, 0, 1))

    hand(12, 66, 1.95, 13, 0.30)
    hand(92.5, 28, -1.3, 12.5, 0.34)
    tone = tone * (1 - D) + D * (0.07 + 0.42 * LL**2)
    al = np.maximum(al, D * 0.95)
    al0 = al
    al = al + (1 - al) * back * 0.6
    tone = (tone * al0 + 0.40 * (al - al0)) / np.maximum(al, 1e-4)
    tone = np.clip(tone, 0, 1)[..., None]
    col = np.array([0.030, 0.026, 0.055]) * (1 - tone) + np.array([0.80, 0.83, 0.98]) * tone
    # the head: a dead king under an iron crown
    h = Relief(0, 0, 100, 100, K)
    hx, hy = 47, 19
    h.tube(
        [
            (hx, hy - 3, 0, 8.2),
            (hx, hy + 1, 1, 7.8),
            (hx - 0.4, hy + 7, 1, 5.2),
            (hx - 0.6, hy + 10.6, 1, 3.4),
        ],
        n=10,
    )
    for m in (-1, 1):
        f = lambda x: hx + m * x
        h.tube([(f(0.8), hy + 0.6, 8, 1.0), (f(4), hy - 0.9, 8, 1.25), (f(7), hy - 1.6, 5.4, 0.8)])
        h.tube([(f(6.4), hy + 3.2, 5, 1.2), (f(3.6), hy + 5, 6.6, 1.0), (f(3), hy + 9, 4.6, 0.8)])
        h.pit(f(3.5), hy + 1.9, 2.3, 1.6, 3.4)
        h.pit(f(3.8), hy + 7, 1.5, 2, 1.6)
    h.pit(hx, hy + 4.6, 0.9, 1.7, 2)
    [h.pit(hx - 2.4 + i * 1.0, hy + 8.6, 0.32, 1.5, 1.7) for i in range(6)]
    b, Xh, Yh = h.win(hx - 9.6, hy - 7.4, hx + 9.6, hy - 2.4)
    v = (Xh - hx) / 9.4
    bow = hy - 5.2 + 1.4 * np.sqrt(np.clip(1 - v * v, 0, 1))
    w = np.abs(Yh - bow)
    h.put(
        b,
        (3 + np.sqrt(np.clip(1 - v * v, 0, 1)) * 8 + 1.1 * (w > 1.15)).astype(np.float32),
        (np.abs(v) < 1) & (w < 1.9),
    )
    for i, (u, l) in enumerate(((-0.96, 10), (-0.56, 7.5), (0, 11.5), (0.56, 7.5), (0.96, 10))):
        x = hx + u * 9
        z = 3 + math.sqrt(1 - min(1, u * u)) * 8
        h.tube(
            [
                (x, hy - 5.4, z, 1.5),
                (x + u * 1.5, hy - 5.4 - l * 0.5, z, 1.05),
                (x + u * 1.2, hy - 5.4 - l, z - 0.5, 0.12),
            ],
            n=10,
        )
        h.ball(x, hy - 4.7, z + 0.8, 0.75)
    on = h.Z > -500
    Fh = ndimage.gaussian_filter(np.where(on, h.Z, -3) + (noise2(h, 1.6, 1.6, 5, 3) - 0.5) * 0.9, 0.9)
    nx, ny, nz, dif = light(Fh, K, (-0.55, -0.6, 0.5))
    ao = np.exp(-np.clip(ndimage.gaussian_filter(Fh, 1.4 * K) - Fh, 0, None) * 0.34)
    spec = np.clip(nx * -0.35 + ny * -0.38 + nz * 0.85, 0, 1) ** 22
    lm = (
        (np.clip(dif, 0, 1) ** 1.3 * 0.62 + 0.07) * ao
        + spec * 0.35 * ao
        + np.clip(nx * 0.8 - ny * 0.1, 0, 1) ** 3 * 0.3
    )
    ch = np.stack([0.03 + lm * 1.02, 0.03 + lm * 1.02, 0.055 + lm * 1.10], -1)
    ah = ndimage.gaussian_filter(on.astype(np.float32), 1.0)[..., None]
    ah = ah * np.clip((hy + 15.5 - Y) / 5, 0, 1)[..., None]
    Z_ = 1.26
    big = lambda q: ndimage.affine_transform(
        q, (1 / Z_, 1 / Z_), ((2 - 2 / Z_) * K, (47 - 47 / Z_) * K), order=1
    )
    ah = big(ah[..., 0])[..., None]
    ch = np.dstack([big(ch[..., i]) for i in range(3)])
    dk = np.exp(-(((X - 49) / 17) ** 2 + ((Y - 38) / 9) ** 2) * 1.2)[..., None] * 0.6
    col = col * (1 - dk * (1 - ah))
    col = col * (1 - ah) + ch * ah
    al = np.maximum(al, ah[..., 0])
    for m in (-1, 1):
        g = (X - hx - m * 4.4) ** 2 / 2.2 + (Y - 26) ** 2 / 1.1
        col += np.exp(-g / 4.5)[..., None] * np.array([0.75, 0.38, 0.05])
        e = np.exp(-(g**1.4))[..., None]
        col = col * (1 - e) + np.array([1, 0.90, 0.42]) * e
    halo = np.clip(ndimage.gaussian_filter(al, K * 1.5) * 0.5, 0, 1)
    al2 = np.maximum(al, halo * 0.8)
    img = np.dstack(
        [
            np.clip(
                col * al[..., None] / np.maximum(al2, 1e-3)[..., None]
                + np.array([0.10, 0.09, 0.16]) * (1 - al / np.maximum(al2, 1e-3))[..., None],
                0,
                1,
            ),
            al2,
        ]
    ).astype(np.float32)
    return save(img, 320 / s.w, "wraith.webp", 88)


if __name__ == "__main__":
    tomb()
    wraith()
